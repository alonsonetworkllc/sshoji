use crate::domains::files::{
    locations::Locations,
    types::{Entry, FileError, Kind, Listing},
};
use std::{
    path::Path,
    time::{SystemTime, UNIX_EPOCH},
};

pub fn execute(locations: &Locations, id: &str, path: &str) -> Result<Listing, FileError> {
    let disk = locations.get(id)?;
    let folder = Path::new(path);
    if !folder.is_absolute() {
        return Err(FileError::Failed);
    }
    let mut entries = Vec::new();
    for (name, details) in disk.children(folder)? {
        let (target, folder) = if details.kind == Kind::Link {
            let link = folder.join(&name);
            (
                unless_closed(disk.read_link(&link))?
                    .map(|target| target.to_string_lossy().into_owned()),
                // A broken link resolves to nothing.
                unless_closed(disk.is_folder(&link))?.unwrap_or(false),
            )
        } else {
            (None, details.kind == Kind::Folder)
        };
        entries.push(Entry {
            name: name.to_string_lossy().into_owned(),
            kind: details.kind,
            folder,
            size: details.size,
            modified: details.modified.map(seconds),
            permissions: permissions(details.mode),
            target,
        });
    }
    entries
        .sort_by_cached_key(|entry| (!entry.folder, entry.name.to_lowercase(), entry.name.clone()));
    Ok(Listing {
        path: path.into(),
        entries,
    })
}

fn unless_closed<T>(result: Result<T, FileError>) -> Result<Option<T>, FileError> {
    match result {
        Err(FileError::Closed) => Err(FileError::Closed),
        result => Ok(result.ok()),
    }
}

fn seconds(time: SystemTime) -> i64 {
    match time.duration_since(UNIX_EPOCH) {
        Ok(after) => after.as_secs() as i64,
        Err(before) => -(before.duration().as_secs() as i64),
    }
}

fn permissions(mode: u32) -> String {
    (0..9)
        .rev()
        .map(|bit| match mode >> bit & 1 {
            0 => '-',
            _ => ['x', 'w', 'r'][bit % 3],
        })
        .collect()
}
