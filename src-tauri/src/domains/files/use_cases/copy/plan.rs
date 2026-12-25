use super::{Stop, check, collides, find};
use crate::domains::files::{
    disk::{Details, Disk},
    types::{CopyRequest, Existing, FileError, Kind},
};
use std::{
    collections::HashSet,
    ffi::{OsStr, OsString},
    path::{Path, PathBuf},
    sync::atomic::AtomicBool,
};

pub enum Plan {
    /// Names in use and a change to `~/.ssh` are for the caller to decide about first.
    Ask { names: Vec<String>, ssh: bool },
    /// Every folder comes before its contents.
    Ready { steps: Vec<Step>, skipped: u64 },
}

pub struct Step {
    pub source: PathBuf,
    pub target: PathBuf,
    pub details: Details,
    /// The target may exist because its top-level item replaces another.
    pub merge: bool,
}

impl Step {
    pub fn bytes(&self) -> u64 {
        if self.details.kind == Kind::File {
            self.details.size
        } else {
            0
        }
    }
}

/// Reads both sides and writes nothing, so a refusal here leaves everything as it was.
pub fn execute(
    from: &dyn Disk,
    to: &dyn Disk,
    home: &Path,
    request: &CopyRequest,
    cancelled: &AtomicBool,
) -> Result<Plan, Stop> {
    let folder = Path::new(&request.folder);
    if !folder.is_absolute() {
        return Err(FileError::Failed.into());
    }
    if !to.is_folder(folder)? {
        return Err(FileError::NotFolder.into());
    }
    let mut pending = Vec::new();
    let mut targets = HashSet::new();
    let mut taken = Vec::new();
    let mut skipped = 0;
    for path in &request.paths {
        check(cancelled)?;
        let source = PathBuf::from(path);
        let name = source
            .file_name()
            .filter(|_| source.is_absolute())
            .ok_or(FileError::Failed)?;
        let details = from.inspect(&source)?;
        if details.kind == Kind::Other {
            skipped += 1;
            continue;
        }
        let mut target = folder.join(name);
        // Two selected items from different folders can share a name.
        let mut merge = targets.contains(&target) || find(to, &target)?.is_some();
        if merge {
            match request.existing {
                Existing::Ask => {
                    taken.push(name.to_string_lossy().into_owned());
                    continue;
                }
                Existing::Skip => {
                    skipped += 1;
                    continue;
                }
                Existing::Replace => {
                    if replaces_itself(from, to, &source, folder)? {
                        skipped += 1;
                        continue;
                    }
                }
                Existing::KeepBoth => {
                    let mut number = 2;
                    while merge {
                        check(cancelled)?;
                        target = folder.join(numbered(name, details.kind, number));
                        merge = targets.contains(&target) || find(to, &target)?.is_some();
                        number += 1;
                    }
                }
            }
        }
        targets.insert(target.clone());
        pending.push(Step {
            source,
            target,
            details,
            merge,
        });
    }
    let ssh = request.existing == Existing::Ask && changes_ssh(to, home, request)?;
    if !taken.is_empty() || (ssh && !pending.is_empty()) {
        return Ok(Plan::Ask { names: taken, ssh });
    }

    pending.reverse();
    let mut steps = Vec::new();
    while let Some(step) = pending.pop() {
        check(cancelled)?;
        if step.merge && collides(find(to, &step.target)?, step.details.kind) {
            return Err(FileError::Failed.into());
        }
        if step.details.kind == Kind::Folder {
            for (name, details) in from.children(&step.source)? {
                if details.kind == Kind::Other {
                    skipped += 1;
                    continue;
                }
                pending.push(Step {
                    source: step.source.join(&name),
                    target: step.target.join(&name),
                    details,
                    merge: step.merge,
                });
            }
        }
        steps.push(step);
    }
    Ok(Plan::Ready { steps, skipped })
}

/// Whether the copy puts anything in `~/.ssh` on this computer.
fn changes_ssh(to: &dyn Disk, home: &Path, request: &CopyRequest) -> Result<bool, FileError> {
    if to.address().is_some() {
        return Ok(false);
    }
    let folder = to.resolve(Path::new(&request.folder))?;
    let ssh = to.resolve(home)?.join(".ssh");
    // The folder can be a link to one kept elsewhere, or not exist yet.
    let real = match to.resolve(&ssh) {
        Ok(real) => real,
        Err(FileError::NotFound) => ssh.clone(),
        Err(error) => return Err(error),
    };
    Ok(folder.starts_with(&real)
        || request
            .paths
            .iter()
            .filter_map(|path| Path::new(path).file_name())
            .map(|name| folder.join(name))
            .any(|target| ssh.starts_with(&target) || real.starts_with(&target)))
}

/// Fails when the source and the item it replaces contain each other, which would change the source.
fn replaces_itself(
    from: &dyn Disk,
    to: &dyn Disk,
    source: &Path,
    folder: &Path,
) -> Result<bool, FileError> {
    let (Some(parent), Some(name)) = (source.parent(), source.file_name()) else {
        return Err(FileError::Failed);
    };
    if from.address() != to.address() {
        return Ok(false);
    }
    let source = from.resolve(parent)?.join(name);
    let target = to.resolve(folder)?.join(name);
    if source == target {
        return Ok(true);
    }
    if source.starts_with(&target) || target.starts_with(&source) {
        return Err(FileError::Failed);
    }
    Ok(false)
}

fn numbered(name: &OsStr, kind: Kind, number: u32) -> OsString {
    let path = Path::new(name);
    let (stem, extension) = match path.file_stem() {
        Some(stem) if kind != Kind::Folder => (stem, path.extension()),
        _ => (name, None),
    };
    let mut result = stem.to_owned();
    result.push(format!(" {number}"));
    if let Some(extension) = extension {
        result.push(".");
        result.push(extension);
    }
    result
}
