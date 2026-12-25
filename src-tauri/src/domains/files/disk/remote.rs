use super::{Details, Disk, Sink, Source, sibling};
use crate::domains::{
    connections::{Outcome, transport::Connection},
    files::types::{FileError, Kind},
};
use ssh2::{ErrorCode, FileStat, FileType, OpenFlags, OpenType, RenameFlags, Sftp};
use std::{
    ffi::OsString,
    io::{self, Read, Write},
    net::{Shutdown, SocketAddr, TcpStream},
    path::{Component, Path, PathBuf},
    sync::atomic::{AtomicBool, Ordering},
    time::{Duration, SystemTime, UNIX_EPOCH},
};

/// Each call locks the session only while it runs, so listings fit between the parts of a copy.
pub struct Remote {
    sftp: Sftp,
    stream: TcpStream,
    address: SocketAddr,
    closed: AtomicBool,
}

struct RemoteFile<'a> {
    file: ssh2::File,
    remote: &'a Remote,
}

impl Remote {
    /// `stall` limits each request, not the life of the session.
    pub fn open(connection: Connection, stall: Duration) -> Result<Self, Outcome> {
        let Connection { session, stream } = connection;
        let address = stream.peer_addr().map_err(|_| Outcome::Unreachable)?;
        let _ = stream.set_nodelay(true);
        session.set_timeout(stall.as_millis().min(u32::MAX as u128) as u32);
        let sftp = session.sftp().map_err(|error| match error.code() {
            ErrorCode::Session(-9 | -30) => Outcome::Timeout,
            ErrorCode::Session(-7 | -13 | -43) => Outcome::Unreachable,
            _ => Outcome::Unsupported,
        })?;
        Ok(Self {
            sftp,
            stream,
            address,
            closed: AtomicBool::new(false),
        })
    }

    fn call<T>(&self, run: impl FnOnce(&Sftp) -> Result<T, ssh2::Error>) -> Result<T, FileError> {
        if self.closed.load(Ordering::Relaxed) {
            return Err(FileError::Closed);
        }
        run(&self.sftp).map_err(|error| self.error(&error))
    }

    fn error(&self, error: &ssh2::Error) -> FileError {
        match error.code() {
            ErrorCode::SFTP(2 | 10) => FileError::NotFound,
            ErrorCode::SFTP(3 | 12) => FileError::Denied,
            ErrorCode::SFTP(14 | 15) => FileError::NoSpace,
            ErrorCode::SFTP(19) => FileError::NotFolder,
            ErrorCode::SFTP(6 | 7) => self.close(),
            // These session errors reject one request. Any other one breaks the connection.
            ErrorCode::SFTP(_)
            | ErrorCode::Session(-6 | -16 | -32 | -34 | -37 | -38 | -39 | i32::MIN) => {
                FileError::Failed
            }
            ErrorCode::Session(_) => self.close(),
        }
    }

    /// A request that never got its reply leaves libssh2 unusable, and later calls must not wait.
    fn close(&self) -> FileError {
        self.closed.store(true, Ordering::Relaxed);
        let _ = self.stream.shutdown(Shutdown::Both);
        FileError::Closed
    }
}

fn details(stat: &FileStat) -> Details {
    Details {
        kind: match stat.file_type() {
            FileType::RegularFile => Kind::File,
            FileType::Directory => Kind::Folder,
            FileType::Symlink => Kind::Link,
            _ => Kind::Other,
        },
        size: stat.size.unwrap_or(0),
        mode: stat.perm.unwrap_or(0) & 0o777,
        modified: stat
            .mtime
            .map(|seconds| UNIX_EPOCH + Duration::from_secs(seconds)),
    }
}

fn attributes(details: &Details) -> FileStat {
    // SFTP v3 has 32-bit times and always sets both.
    let seconds = |time: SystemTime| {
        time.duration_since(UNIX_EPOCH)
            .map_or(0, |time| time.as_secs().min(u32::MAX.into()))
    };
    FileStat {
        size: None,
        uid: None,
        gid: None,
        perm: Some(details.mode),
        atime: details.modified.map(|_| seconds(SystemTime::now())),
        mtime: details.modified.map(seconds),
    }
}

/// A server could answer with a path to make a copy write outside its folder.
fn plain(name: &Path) -> bool {
    let mut parts = name.components();
    matches!(parts.next(), Some(Component::Normal(part)) if part == name.as_os_str())
}

impl Disk for Remote {
    fn address(&self) -> Option<SocketAddr> {
        Some(self.address)
    }

    fn resolve(&self, path: &Path) -> Result<PathBuf, FileError> {
        self.call(|sftp| sftp.realpath(path))
    }

    fn inspect(&self, path: &Path) -> Result<Details, FileError> {
        self.call(|sftp| sftp.lstat(path))
            .map(|stat| details(&stat))
    }

    fn is_folder(&self, path: &Path) -> Result<bool, FileError> {
        self.call(|sftp| sftp.stat(path)).map(|stat| stat.is_dir())
    }

    fn children(&self, folder: &Path) -> Result<Vec<(OsString, Details)>, FileError> {
        let mut handle = match self.call(|sftp| sftp.opendir(folder)) {
            // SFTP v3 has no reply of its own for a path that is not a folder.
            Err(FileError::Failed | FileError::NotFound) if self.is_folder(folder) == Ok(false) => {
                return Err(FileError::NotFolder);
            }
            handle => handle?,
        };
        let mut children = Vec::new();
        loop {
            match handle.readdir() {
                Ok((name, _)) if name == Path::new(".") || name == Path::new("..") => {}
                Ok((name, stat)) if plain(&name) => {
                    children.push((name.into_os_string(), details(&stat)));
                }
                Ok(_) => return Err(FileError::Failed),
                // ssh2 reports the end of the folder this way.
                Err(error) if error.code() == ErrorCode::Session(-16) => return Ok(children),
                Err(error) => return Err(self.error(&error)),
            }
        }
    }

    fn read_link(&self, path: &Path) -> Result<PathBuf, FileError> {
        self.call(|sftp| sftp.readlink(path))
    }

    fn read(&self, path: &Path) -> Result<Box<dyn Source + '_>, FileError> {
        let file = self.call(|sftp| sftp.open(path))?;
        Ok(Box::new(RemoteFile { file, remote: self }))
    }

    fn create(&self, path: &Path) -> Result<Box<dyn Sink + '_>, FileError> {
        let flags = OpenFlags::WRITE | OpenFlags::EXCLUSIVE;
        let file = self.call(|sftp| sftp.open_mode(path, flags, 0o600, OpenType::File))?;
        Ok(Box::new(RemoteFile { file, remote: self }))
    }

    fn create_folder(&self, path: &Path) -> Result<(), FileError> {
        self.call(|sftp| sftp.mkdir(path, 0o700))
    }

    fn finish_folder(&self, path: &Path, details: &Details) -> Result<(), FileError> {
        self.call(|sftp| sftp.setstat(path, attributes(details)))
    }

    fn create_link(&self, path: &Path, target: &Path, _: &Details) -> Result<(), FileError> {
        self.call(|sftp| sftp.symlink(target, path))
    }

    fn rename(&self, from: &Path, to: &Path) -> Result<(), FileError> {
        self.call(|sftp| sftp.rename(from, to, Some(RenameFlags::empty())))
    }

    fn replace(&self, from: &Path, to: &Path) -> Result<(), FileError> {
        let old = sibling(to);
        self.rename(to, &old)?;
        if let Err(error) = self.rename(from, to) {
            let _ = self.rename(&old, to);
            return Err(error);
        }
        self.remove(&old)
    }

    fn remove(&self, path: &Path) -> Result<(), FileError> {
        self.call(|sftp| sftp.unlink(path))
    }
}

impl RemoteFile<'_> {
    /// ssh2 drops the code of read and write errors, so ask the server what is wrong.
    fn error(&mut self, error: io::Error, needed: usize) -> FileError {
        if error.kind() == io::ErrorKind::TimedOut {
            return self.remote.close();
        }
        match self.file.statvfs() {
            Ok(space) if space.f_bavail.saturating_mul(space.f_frsize) < needed as u64 => {
                FileError::NoSpace
            }
            Ok(_) => FileError::Failed,
            Err(error) => match self.remote.error(&error) {
                FileError::Closed => FileError::Closed,
                _ => FileError::Failed,
            },
        }
    }
}

impl Source for RemoteFile<'_> {
    fn read(&mut self, buffer: &mut [u8]) -> Result<usize, FileError> {
        self.file.read(buffer).map_err(|error| self.error(error, 0))
    }
}

impl Sink for RemoteFile<'_> {
    fn write(&mut self, bytes: &[u8]) -> Result<(), FileError> {
        self.file
            .write_all(bytes)
            .map_err(|error| self.error(error, bytes.len()))
    }

    fn finish(mut self: Box<Self>, details: &Details) -> Result<(), FileError> {
        self.file
            .setstat(attributes(details))
            .and_then(|()| self.file.close())
            .map_err(|error| self.remote.error(&error))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_only_plain_names_from_a_server() {
        for name in ["file", ".hidden", "a b", "..."] {
            assert!(plain(Path::new(name)), "{name}");
        }
        for name in ["", ".", "..", "/", "/etc/passwd", "../up", "a/b", "a/"] {
            assert!(!plain(Path::new(name)), "{name}");
        }
    }
}
