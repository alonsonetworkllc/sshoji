use crate::domains::files::{
    copies::Copies,
    disk::{Disk, sibling},
    locations::Locations,
    types::{CopyRequest, CopyResult, FileError, Kind, Progress},
};
use plan::{Plan, Step};
use std::{
    path::Path,
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, Instant},
};

mod plan;

pub(in crate::domains::files) const BUFFER: usize = 256 * 1024;
pub(super) const REPORT_EVERY: Duration = Duration::from_millis(100);

pub(super) enum Stop {
    Cancelled,
    Failed(FileError),
}

impl From<FileError> for Stop {
    fn from(error: FileError) -> Self {
        Self::Failed(error)
    }
}

pub fn execute(
    locations: &Locations,
    copies: &Copies,
    home: &Path,
    request: &CopyRequest,
    progress: impl FnMut(Progress),
) -> Result<CopyResult, FileError> {
    let from = locations.get(&request.from)?;
    let to = locations.get(&request.to)?;
    let running = copies.start(&request.id, [from.machine(), to.machine()])?;
    let result = plan::execute(&*from, &*to, home, request, &running.cancelled).and_then(|plan| {
        let (steps, skipped) = match plan {
            Plan::Ask { names, ssh } => return Ok(CopyResult::Ask { names, ssh }),
            Plan::Ready { steps, skipped } => (steps, skipped),
        };
        let mut copy = Copy {
            from: &*from,
            to: &*to,
            cancelled: &running.cancelled,
            progress,
            done: 0,
            total: steps.iter().map(Step::bytes).sum(),
            reported: None,
            buffer: vec![0; BUFFER],
        };
        let copied = copy.run(&steps)?;
        Ok(CopyResult::Done { copied, skipped })
    });
    match result {
        Ok(result) => Ok(result),
        Err(Stop::Cancelled) => Ok(CopyResult::Cancelled),
        Err(Stop::Failed(error)) => Err(error),
    }
}

pub(super) fn check(cancelled: &AtomicBool) -> Result<(), Stop> {
    if cancelled.load(Ordering::Relaxed) {
        return Err(Stop::Cancelled);
    }
    Ok(())
}

/// The kind of item at `path`, if there is one. A link counts as itself.
pub(super) fn find(disk: &dyn Disk, path: &Path) -> Result<Option<Kind>, FileError> {
    match disk.inspect(path) {
        Ok(details) => Ok(Some(details.kind)),
        Err(FileError::NotFound) => Ok(None),
        Err(error) => Err(error),
    }
}

fn collides(current: Option<Kind>, new: Kind) -> bool {
    current.is_some_and(|current| (current == Kind::Folder) != (new == Kind::Folder))
}

struct Copy<'a, P> {
    from: &'a dyn Disk,
    to: &'a dyn Disk,
    cancelled: &'a AtomicBool,
    progress: P,
    done: u64,
    total: u64,
    reported: Option<Instant>,
    buffer: Vec<u8>,
}

impl<P: FnMut(Progress)> Copy<'_, P> {
    fn run(&mut self, steps: &[Step]) -> Result<u64, Stop> {
        let mut copied = 0;
        let mut created = Vec::new();
        let result = steps.iter().try_for_each(|step| {
            if self.place(step)? {
                copied += 1;
                if step.details.kind == Kind::Folder {
                    created.push(step);
                }
            }
            Ok(())
        });
        // Last and innermost first: a read-only folder would refuse its own children.
        let mut finished = Ok(());
        for step in created.iter().rev() {
            finished = finished.and(self.to.finish_folder(&step.target, &step.details));
        }
        result.and(finished.map_err(Stop::Failed))?;
        // A source that shrank during the copy must not leave the bar short.
        self.done = self.total;
        self.report(steps.last().map_or(Path::new(""), |step| &step.source));
        Ok(copied)
    }

    /// Returns false for a folder that was already there.
    fn place(&mut self, step: &Step) -> Result<bool, Stop> {
        check(self.cancelled)?;
        let current = if step.merge {
            find(self.to, &step.target)?
        } else {
            None
        };
        if collides(current, step.details.kind) {
            return Err(FileError::Failed.into());
        }
        if step.details.kind == Kind::Folder {
            if current.is_none() {
                // Only its owner can open it until it is finished.
                self.to.create_folder(&step.target, 0o700)?;
            }
            return Ok(current.is_none());
        }
        let temporary = sibling(&step.target);
        let result = self.write(step, &temporary).and_then(|()| {
            if current.is_some() {
                self.to.replace(&temporary, &step.target)?;
            } else {
                self.to.rename(&temporary, &step.target)?;
            }
            Ok(())
        });
        if result.is_err() {
            let _ = self.to.remove(&temporary);
        }
        result.map(|()| true)
    }

    fn write(&mut self, step: &Step, temporary: &Path) -> Result<(), Stop> {
        if step.details.kind == Kind::Link {
            let target = self.from.read_link(&step.source)?;
            self.to.create_link(temporary, &target, &step.details)?;
            return Ok(());
        }
        let mut source = self.from.read(&step.source)?;
        let mut sink = self.to.create(temporary)?;
        loop {
            // SFTP reads are short. Full writes keep the number of round trips down.
            let mut filled = 0;
            while filled < BUFFER {
                check(self.cancelled)?;
                match source.read(&mut self.buffer[filled..])? {
                    0 => break,
                    count => filled += count,
                }
            }
            if filled > 0 {
                sink.write(&self.buffer[..filled])?;
                self.done = (self.done + filled as u64).min(self.total);
                if self.reported.is_none_or(|at| at.elapsed() >= REPORT_EVERY) {
                    self.report(&step.source);
                }
            }
            if filled < BUFFER {
                break;
            }
        }
        sink.finish(&step.details)?;
        Ok(())
    }

    fn report(&mut self, source: &Path) {
        self.reported = Some(Instant::now());
        (self.progress)(Progress {
            done: self.done,
            total: self.total,
            name: source
                .file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned(),
        });
    }
}
