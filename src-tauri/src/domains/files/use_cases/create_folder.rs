use super::copy::find;
use crate::domains::files::{
    guard,
    locations::Locations,
    types::{Change, FileError, Item},
};
use std::path::Path;

/// Creates an empty folder. Nothing changes until `confirmed` when it goes in `~/.ssh` here.
pub fn execute(
    locations: &Locations,
    home: &Path,
    location: &str,
    item: &Item,
    confirmed: bool,
) -> Result<Change, FileError> {
    let disk = locations.get(location)?;
    let path = guard::child(&guard::open(&*disk, &item.folder)?, &item.name)?;
    if find(&*disk, &path)?.is_some() {
        return Err(FileError::Exists);
    }
    if !confirmed && guard::changes_ssh(&*disk, home, [path.clone()])? {
        return Ok(Change::Confirm);
    }
    disk.create_folder(&path, 0o777)?;
    Ok(Change::Done)
}
