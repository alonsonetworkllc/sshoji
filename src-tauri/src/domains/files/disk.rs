use super::types::{FileError, Kind};
use std::{
    ffi::OsString,
    net::SocketAddr,
    path::{Component, Path, PathBuf},
    time::SystemTime,
};

pub mod local;
pub mod remote;

#[derive(Clone, Copy)]
pub struct Details {
    pub kind: Kind,
    pub size: u64,
    /// Only the nine permission bits, so setuid, setgid and sticky never travel.
    pub mode: u32,
    pub modified: Option<SystemTime>,
}

pub trait Disk: Send + Sync {
    /// The server behind this disk, or `None` for this computer.
    fn address(&self) -> Option<SocketAddr>;
    fn resolve(&self, path: &Path) -> Result<PathBuf, FileError>;
    /// Describes the item itself, without following a link.
    fn inspect(&self, path: &Path) -> Result<Details, FileError>;
    /// Follows links.
    fn is_folder(&self, path: &Path) -> Result<bool, FileError>;
    fn children(&self, folder: &Path) -> Result<Vec<(OsString, Details)>, FileError>;
    fn read_link(&self, path: &Path) -> Result<PathBuf, FileError>;
    fn read(&self, path: &Path) -> Result<Box<dyn Source + '_>, FileError>;
    /// Creates a new file that only its owner can read until it is finished.
    fn create(&self, path: &Path) -> Result<Box<dyn Sink + '_>, FileError>;
    /// Creates a new folder. The system can leave out some of the permissions in `mode`.
    fn create_folder(&self, path: &Path, mode: u32) -> Result<(), FileError>;
    fn finish_folder(&self, path: &Path, details: &Details) -> Result<(), FileError>;
    fn create_link(&self, path: &Path, target: &Path, details: &Details) -> Result<(), FileError>;
    /// Fails when `to` exists.
    fn rename(&self, from: &Path, to: &Path) -> Result<(), FileError>;
    /// Moves `from` over the existing file or link `to`.
    fn replace(&self, from: &Path, to: &Path) -> Result<(), FileError>;
    /// Removes a file or link, never a folder.
    fn remove(&self, path: &Path) -> Result<(), FileError>;
    /// Removes an empty folder, never a link to one.
    fn remove_folder(&self, path: &Path) -> Result<(), FileError>;
}

pub trait Source {
    /// Returns 0 at the end of the file.
    fn read(&mut self, buffer: &mut [u8]) -> Result<usize, FileError>;
}

pub trait Sink {
    fn write(&mut self, bytes: &[u8]) -> Result<(), FileError>;
    /// Applies the final mode and time and reports errors that only closing reveals.
    fn finish(self: Box<Self>, details: &Details) -> Result<(), FileError>;
}

/// Whether `name` is one plain name, so that joining it to a folder stays inside that folder.
pub fn plain(name: &Path) -> bool {
    let mut parts = name.components();
    matches!(parts.next(), Some(Component::Normal(part)) if part == name.as_os_str())
        && !name.as_os_str().as_encoded_bytes().contains(&0)
}

/// A hidden, unique name next to `path`, for items that are not in place yet.
pub fn sibling(path: &Path) -> PathBuf {
    let name = path.file_name().unwrap_or_default().to_string_lossy();
    // Leave room for the suffix within the usual 255 byte limit.
    let short = &name[..name.floor_char_boundary(200)];
    path.with_file_name(format!(".{short}.sshui-{}", uuid::Uuid::new_v4()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_plain_names() {
        for name in ["file", ".hidden", "a b", "..."] {
            assert!(plain(Path::new(name)), "{name}");
        }
        for name in [
            "",
            ".",
            "..",
            "/",
            "/etc/passwd",
            "../up",
            "a/b",
            "a/",
            "a\0b",
        ] {
            assert!(!plain(Path::new(name)), "{name}");
        }
    }
}
