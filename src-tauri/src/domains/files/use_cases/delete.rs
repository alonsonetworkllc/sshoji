use super::copy::{REPORT_EVERY, Stop, check, find};
use crate::domains::files::{
    copies::Copies,
    disk::Disk,
    guard,
    locations::Locations,
    types::{DeleteRequest, DeleteResult, FileError, Kind, Progress},
};
use std::{
    path::{Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
    time::Instant,
};

struct Step {
    path: PathBuf,
    folder: bool,
    /// Why the folder could not be read.
    error: Option<FileError>,
}

/// Hands items on this computer to `trash`, and removes them for good on a host.
/// Nothing changes until `confirmed`.
pub fn execute(
    locations: &Locations,
    copies: &Copies,
    home: &Path,
    request: &DeleteRequest,
    trash: impl Fn(&Path) -> Result<(), FileError>,
    mut progress: impl FnMut(Progress),
) -> Result<DeleteResult, FileError> {
    let disk = locations.get(&request.location)?;
    let running = copies.start_alone(&request.id, disk.address())?;
    let cancelled = &*running.cancelled;
    let paths = guard::locate(&*disk, home, &request.items)?;
    if !request.confirmed {
        let ssh = guard::changes_ssh(&*disk, home, paths.into_iter().flatten())?;
        return Ok(DeleteResult::Confirm { ssh });
    }

    let local = disk.address().is_none();
    let plans = paths
        .into_iter()
        .map(|path| {
            let Some(path) = path else {
                return Ok(Vec::new());
            };
            if local {
                // The Trash takes a folder whole.
                return Ok(vec![Step {
                    path,
                    folder: false,
                    error: None,
                }]);
            }
            walk(&*disk, path, cancelled)
        })
        .collect();
    let plans: Vec<Vec<Step>> = match plans {
        Ok(plans) => plans,
        Err(Stop::Cancelled) => Vec::new(),
        Err(Stop::Failed(error)) => return Err(error),
    };

    let total = plans.iter().map(|steps| steps.len() as u64).sum();
    let (mut done, mut removed) = (0, 0);
    let (mut left, mut error) = (Vec::new(), None);
    let mut checked = PathBuf::new();
    let mut reported: Option<Instant> = None;
    for (at, item) in request.items.iter().enumerate() {
        let steps = plans.get(at);
        // Without steps, the item was gone before the deletion began.
        let mut gone = steps.is_some_and(Vec::is_empty);
        for step in steps.into_iter().flatten() {
            if check(cancelled).is_err() || error == Some(FileError::Closed) {
                gone = false;
                break;
            }
            if reported.is_none_or(|at| at.elapsed() >= REPORT_EVERY) {
                reported = Some(Instant::now());
                let name = step.path.file_name().unwrap_or_default();
                progress(Progress {
                    done,
                    total,
                    name: name.to_string_lossy().into_owned(),
                });
            }
            let result = in_place(&*disk, &step.path, &mut checked).and_then(|()| {
                if local {
                    trash(&step.path)
                } else if step.folder {
                    disk.remove_folder(&step.path)
                } else {
                    disk.remove(&step.path)
                }
            });
            done += 1;
            gone = match result {
                Ok(()) => true,
                // OpenSSH also answers this way when a link took the place of a folder.
                Err(FileError::NotFound) => find(&*disk, &step.path) == Ok(None),
                Err(_) => false,
            };
            match result {
                Ok(()) => removed += 1,
                Err(FileError::NotFound) if gone => {}
                Err(FileError::Closed) => error = Some(FileError::Closed),
                // A folder stays because of what is still in it, so the first reason is the useful one.
                Err(reason) => error = error.or(step.error).or(Some(reason)),
            }
        }
        if !gone {
            left.push(item.name.clone());
        }
    }
    Ok(DeleteResult::Deleted {
        removed,
        cancelled: !left.is_empty() && cancelled.load(Ordering::Relaxed),
        left,
        error,
    })
}

/// Lists everything to remove, contents before their folder, or nothing for an item that is gone.
/// A link is one item and is never opened.
fn walk(disk: &dyn Disk, path: PathBuf, cancelled: &AtomicBool) -> Result<Vec<Step>, Stop> {
    let Some(kind) = find(disk, &path)? else {
        return Ok(Vec::new());
    };
    let mut pending = vec![(path, kind)];
    let mut steps = Vec::new();
    while let Some((path, kind)) = pending.pop() {
        check(cancelled)?;
        let folder = kind == Kind::Folder;
        let mut error = None;
        if folder {
            match disk.children(&path) {
                Ok(children) => pending.extend(
                    children
                        .into_iter()
                        .map(|(name, details)| (path.join(name), details.kind)),
                ),
                Err(FileError::Closed) => return Err(FileError::Closed.into()),
                Err(reason) => error = Some(reason),
            }
        }
        steps.push(Step {
            path,
            folder,
            error,
        });
    }
    steps.reverse();
    Ok(steps)
}

/// Fails when a folder on the way became a link after the walk, which would lead somewhere else.
fn in_place(disk: &dyn Disk, path: &Path, checked: &mut PathBuf) -> Result<(), FileError> {
    let folder = path.parent().ok_or(FileError::Failed)?;
    if folder != checked {
        if disk.resolve(folder)? != folder {
            return Err(FileError::Failed);
        }
        folder.clone_into(checked);
    }
    Ok(())
}
