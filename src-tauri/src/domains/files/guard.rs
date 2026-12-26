use super::{
    disk::{Disk, plain},
    types::{FileError, Item, Kind},
};
use std::path::{Path, PathBuf};

/// Where the items really are, or `None` for one that is gone. A link counts as itself.
/// Refuses a home folder and what holds it.
pub fn locate<'a>(
    disk: &dyn Disk,
    home: &Path,
    items: &'a [Item],
) -> Result<Vec<Option<PathBuf>>, FileError> {
    let local = disk.machine().is_none();
    let homes = if local {
        vec![home.to_owned(), disk.resolve(home)?]
    } else {
        vec![disk.resolve(Path::new("."))?]
    };
    let mut folder: Option<(&str, PathBuf)> = None;
    let mut place = |item: &'a Item| {
        // Selected items mostly share a folder, and asking a host takes a round trip.
        let parent = match &folder {
            Some((name, parent)) if *name == item.folder => parent,
            _ => &folder.insert((&item.folder, open(disk, &item.folder)?)).1,
        };
        let mut path = child(parent, &item.name)?;
        // The disk here can find the same folder under another case of its name.
        if local && disk.inspect(&path)?.kind == Kind::Folder {
            path = disk.resolve(&path)?;
        }
        if homes.iter().any(|home| home.starts_with(&path)) {
            return Err(FileError::Protected);
        }
        Ok(path)
    };
    items
        .iter()
        .map(|item| match place(item) {
            Err(FileError::NotFound) => Ok(None),
            path => path.map(Some),
        })
        .collect()
}

pub fn open(disk: &dyn Disk, folder: &str) -> Result<PathBuf, FileError> {
    let folder = Path::new(folder);
    if !folder.is_absolute() {
        return Err(FileError::Failed);
    }
    disk.resolve(folder)
}

pub fn child(folder: &Path, name: &str) -> Result<PathBuf, FileError> {
    if !plain(Path::new(name)) {
        return Err(FileError::Name);
    }
    Ok(folder.join(name))
}

/// Whether a change to any of `paths` changes `~/.ssh` on this computer. Their folders are resolved.
pub fn changes_ssh(
    disk: &dyn Disk,
    home: &Path,
    paths: impl IntoIterator<Item = PathBuf>,
) -> Result<bool, FileError> {
    if disk.machine().is_some() {
        return Ok(false);
    }
    let ssh = disk.resolve(home)?.join(".ssh");
    // The folder can be a link to one kept elsewhere, or not exist yet.
    let real = match disk.resolve(&ssh) {
        Ok(real) => real,
        Err(FileError::NotFound) => ssh.clone(),
        Err(error) => return Err(error),
    };
    Ok(paths
        .into_iter()
        .any(|path| path.starts_with(&real) || real.starts_with(&path) || ssh.starts_with(&path)))
}
