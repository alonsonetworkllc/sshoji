use crate::domains::files::{locations::Locations, types::FileError};
use std::{path::Path, process::Command};

/// Shows an item of this computer in Finder. A host's files have no place there.
pub fn execute(locations: &Locations, id: &str, path: &str) -> Result<(), FileError> {
    let disk = locations.get(id)?;
    let path = Path::new(path);
    if disk.address().is_some() || !path.is_absolute() {
        return Err(FileError::Failed);
    }
    disk.inspect(path)?;
    let status = Command::new("/usr/bin/open").arg("-R").arg(path).status();
    match status {
        Ok(status) if status.success() => Ok(()),
        _ => Err(FileError::Failed),
    }
}
