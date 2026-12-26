use std::io::{self, ErrorKind, Read};
use std::path::{Component, Path, PathBuf};

use glob::{MatchOptions, Pattern};

use super::super::types::Code;

pub mod write;

#[cfg(unix)]
mod unix;
#[cfg(unix)]
pub(crate) use unix::Directory;
#[cfg(windows)]
mod windows;
#[cfg(windows)]
pub(crate) use windows::Directory;

pub type FileId = (u64, u64);
pub const BYTE_LIMIT: usize = 2 * 1024 * 1024;

pub enum Failure {
    Missing,
    Problem(Code),
}

impl From<io::Error> for Failure {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            ErrorKind::NotFound => Self::Missing,
            _ => Self::Problem(Code::Unreadable),
        }
    }
}

pub struct Config {
    root: PathBuf,
    dir: Directory,
    bytes_left: u64,
    entries_left: usize,
}

pub struct Expansion {
    pub paths: Vec<PathBuf>,
    pub unreadable: bool,
}

/// Accept only text that can be a configuration and holds no private key.
fn decode(bytes: Vec<u8>) -> Option<String> {
    String::from_utf8(bytes).ok().filter(|text| {
        !text.contains('\0')
            && !text.contains("PRIVATE KEY-----")
            && !text.starts_with("PuTTY-User-Key-File-")
    })
}

impl Config {
    pub fn open(home: &Path) -> io::Result<Self> {
        if !home.is_absolute() {
            return Err(ErrorKind::InvalidInput.into());
        }
        let root = home.join(".ssh");
        Ok(Self {
            dir: Directory::open(&root)?,
            root,
            bytes_left: BYTE_LIMIT as u64,
            entries_left: 4096,
        })
    }

    pub fn read(&mut self, path: &Path, stack: &[FileId]) -> Result<(FileId, String), Failure> {
        let parent = path.parent().ok_or(Failure::Problem(Code::Outside))?;
        let name = path.file_name().ok_or(Failure::Problem(Code::Outside))?;
        let (file, id) = self.dir.at(parent, |dir| dir.file(name)).map_err(|error| {
            if error.kind() == ErrorKind::NotADirectory {
                Failure::Missing
            } else {
                error.into()
            }
        })?;
        if stack.contains(&id) {
            return Err(Failure::Problem(Code::Cycle));
        }
        let mut bytes = Vec::new();
        let count = file.take(self.bytes_left + 1).read_to_end(&mut bytes)? as u64;
        if count > self.bytes_left {
            self.bytes_left = 0;
            return Err(Failure::Problem(Code::Limit));
        }
        self.bytes_left -= count;
        let text = decode(bytes).ok_or(Failure::Problem(Code::Malformed))?;
        Ok((id, text))
    }

    pub fn relative<'a>(&self, raw: &'a str) -> Result<&'a Path, Code> {
        if raw.contains(['%', '$', '`', '{', '}']) || raw.contains("**") {
            return Err(Code::Unsupported);
        }
        let path = Path::new(raw);
        let relative = if path.is_absolute() {
            path.strip_prefix(&self.root).map_err(|_| Code::Outside)?
        } else if path.starts_with("~") {
            path.strip_prefix("~/.ssh").map_err(|_| Code::Outside)?
        } else if raw.starts_with('~') {
            return Err(Code::Unsupported);
        } else {
            path
        };
        if relative.file_name().is_none() || raw.ends_with(std::path::is_separator) {
            return Err(Code::Malformed);
        }
        if relative
            .components()
            .any(|part| !matches!(part, Component::Normal(_) | Component::CurDir))
        {
            return Err(Code::Outside);
        }
        if relative.components().count() > 32 || relative.as_os_str().len() > 4096 {
            return Err(Code::Limit);
        }

        Ok(relative)
    }

    pub fn expand(&mut self, relative: &Path) -> Result<Expansion, Code> {
        let mut paths = vec![PathBuf::new()];
        let mut unreadable = false;
        for part in relative.iter() {
            let part = part.to_str().ok_or(Code::Malformed)?;
            if part == "." {
                continue;
            }
            if !part.contains(['*', '?', '[']) {
                for path in &mut paths {
                    path.push(part);
                }
                continue;
            }
            // Pattern backtracks on '*'; do not allow unbounded branching per entry.
            if part.matches('*').count() > 2 || part.len() > 255 {
                return Err(Code::Limit);
            }
            let pattern = Pattern::new(part).map_err(|_| Code::Malformed)?;
            let options = MatchOptions {
                require_literal_leading_dot: true,
                ..MatchOptions::new()
            };
            let mut matches = Vec::new();
            for parent in paths {
                let result = self.dir.at(&parent, |dir| {
                    dir.entries(|name| {
                        self.entries_left = self
                            .entries_left
                            .checked_sub(1)
                            .ok_or(ErrorKind::FileTooLarge)?;
                        if name != "." && name != ".." && pattern.matches_with(name, options) {
                            if name.contains(char::is_control) {
                                unreadable = true;
                            } else {
                                matches.push(parent.join(name));
                            }
                        }
                        Ok(())
                    })
                });
                if let Err(err) = result {
                    match err.kind() {
                        ErrorKind::NotADirectory | ErrorKind::NotFound => (),
                        ErrorKind::FileTooLarge => return Err(Code::Limit),
                        _ => unreadable = true,
                    }
                }
            }
            paths = matches;
        }
        paths.sort_unstable_by(|a, b| a.as_os_str().cmp(b.as_os_str()));
        Ok(Expansion { paths, unreadable })
    }
}

impl Directory {
    // Each path component is opened relative to a pinned, non-link parent.
    fn at<T>(&self, path: &Path, visit: impl FnOnce(&Self) -> io::Result<T>) -> io::Result<T> {
        let mut parts = path.components();
        match parts.next() {
            None => visit(self),
            Some(Component::Normal(name)) => self.child(name)?.at(parts.as_path(), visit),
            _ => Err(ErrorKind::PermissionDenied.into()),
        }
    }
}
