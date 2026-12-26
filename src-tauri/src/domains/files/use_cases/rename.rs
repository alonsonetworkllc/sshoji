use super::copy::find;
use crate::domains::files::{
    copies::Copies,
    disk::{Disk, sibling},
    guard,
    locations::Locations,
    types::{Change, FileError, Item},
};
use std::path::Path;

/// Renames an item within its folder. Nothing changes until `confirmed` when it is in `~/.ssh` here.
pub fn execute(
    locations: &Locations,
    copies: &Copies,
    home: &Path,
    location: &str,
    item: &Item,
    name: &str,
    confirmed: bool,
) -> Result<Change, FileError> {
    let disk = locations.get(location)?;
    let id = uuid::Uuid::new_v4().to_string();
    let _running = copies.start_alone(&id, disk.address())?;
    let from = guard::locate(&*disk, home, std::slice::from_ref(item))?
        .remove(0)
        .ok_or(FileError::NotFound)?;
    let folder = from.parent().ok_or(FileError::Failed)?;
    let to = guard::child(folder, name)?;
    if from == to {
        return Ok(Change::Done);
    }
    // Some servers overwrite when they rename, so look first. A link counts even when it is broken.
    let found = find(&*disk, &to)?.is_some();
    if found && !recased(&*disk, folder, item, name)? {
        return Err(FileError::Exists);
    }
    if !confirmed && guard::changes_ssh(&*disk, home, [from.clone(), to.clone()])? {
        return Ok(Change::Confirm);
    }
    if !found {
        disk.rename(&from, &to)?;
        return Ok(Change::Done);
    }
    let passing = sibling(&from);
    disk.rename(&from, &passing)?;
    if let Err(error) = disk.rename(&passing, &to) {
        let _ = disk.rename(&passing, &from);
        return Err(error);
    }
    Ok(Change::Done)
}

/// Whether `name` finds the item itself, on a disk that ignores case.
fn recased(disk: &dyn Disk, folder: &Path, item: &Item, name: &str) -> Result<bool, FileError> {
    Ok(item.name.to_lowercase() == name.to_lowercase()
        && disk
            .children(folder)?
            .iter()
            .all(|(other, _)| other != name))
}
