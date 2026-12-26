use super::{Details, Disk, Sink, Source};
use crate::domains::files::types::{FileError, Kind};
use std::{
    ffi::OsString,
    fs::{self, File, FileTimes, FileType, Metadata},
    io::{self, ErrorKind, Read, Write},
    net::SocketAddr,
    path::{Path, PathBuf},
};

pub struct Local;

fn error(error: io::Error) -> FileError {
    match error.kind() {
        ErrorKind::PermissionDenied | ErrorKind::ReadOnlyFilesystem => FileError::Denied,
        ErrorKind::NotFound => FileError::NotFound,
        ErrorKind::AlreadyExists => FileError::Exists,
        ErrorKind::NotADirectory => FileError::NotFolder,
        ErrorKind::StorageFull | ErrorKind::QuotaExceeded => FileError::NoSpace,
        _ => FileError::Failed,
    }
}

fn kind(file: FileType) -> Kind {
    if file.is_symlink() {
        Kind::Link
    } else if file.is_dir() {
        Kind::Folder
    } else if file.is_file() {
        Kind::File
    } else {
        Kind::Other
    }
}

fn details(meta: &Metadata) -> Details {
    #[cfg(unix)]
    let mode = std::os::unix::fs::PermissionsExt::mode(&meta.permissions()) & 0o777;
    #[cfg(not(unix))]
    let mode = if meta.permissions().readonly() {
        0o555
    } else {
        0o755
    };
    Details {
        kind: kind(meta.file_type()),
        size: meta.len(),
        mode,
        modified: meta.modified().ok(),
    }
}

fn settle(file: &File, details: &Details) -> io::Result<()> {
    if let Some(modified) = details.modified {
        file.set_times(FileTimes::new().set_modified(modified))?;
    }
    #[cfg(unix)]
    file.set_permissions(std::os::unix::fs::PermissionsExt::from_mode(details.mode))?;
    Ok(())
}

impl Disk for Local {
    fn address(&self) -> Option<SocketAddr> {
        None
    }

    fn resolve(&self, path: &Path) -> Result<PathBuf, FileError> {
        fs::canonicalize(path).map_err(error)
    }

    fn inspect(&self, path: &Path) -> Result<Details, FileError> {
        fs::symlink_metadata(path)
            .map(|meta| details(&meta))
            .map_err(error)
    }

    fn is_folder(&self, path: &Path) -> Result<bool, FileError> {
        fs::metadata(path).map(|meta| meta.is_dir()).map_err(error)
    }

    fn children(&self, folder: &Path) -> Result<Vec<(OsString, Details)>, FileError> {
        let mut children = Vec::new();
        for entry in fs::read_dir(folder).map_err(error)? {
            let entry = entry.map_err(error)?;
            let details = match entry.metadata() {
                Ok(meta) => details(&meta),
                Err(error) if error.kind() == ErrorKind::NotFound => continue,
                // One item that refuses inspection must not hide the rest of its folder.
                Err(_) => Details {
                    kind: entry.file_type().map_or(Kind::Other, kind),
                    size: 0,
                    mode: 0,
                    modified: None,
                },
            };
            children.push((entry.file_name(), details));
        }
        Ok(children)
    }

    fn read_link(&self, path: &Path) -> Result<PathBuf, FileError> {
        fs::read_link(path).map_err(error)
    }

    fn read(&self, path: &Path) -> Result<Box<dyn Source + '_>, FileError> {
        let mut options = File::options();
        options.read(true);
        // Refuse a link or pipe that took the file's place after the walk.
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::custom_flags(
            &mut options,
            (rustix::fs::OFlags::NOFOLLOW | rustix::fs::OFlags::NONBLOCK).bits() as i32,
        );
        let file = options.open(path).map_err(error)?;
        if !file.metadata().map_err(error)?.is_file() {
            return Err(FileError::Failed);
        }
        Ok(Box::new(file))
    }

    fn create(&self, path: &Path) -> Result<Box<dyn Sink + '_>, FileError> {
        let mut options = File::options();
        options.write(true).create_new(true);
        #[cfg(unix)]
        std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
        Ok(Box::new(options.open(path).map_err(error)?))
    }

    #[cfg_attr(not(unix), expect(unused_variables))]
    fn create_folder(&self, path: &Path, mode: u32) -> Result<(), FileError> {
        #[cfg_attr(not(unix), expect(unused_mut))]
        let mut builder = fs::DirBuilder::new();
        #[cfg(unix)]
        std::os::unix::fs::DirBuilderExt::mode(&mut builder, mode);
        builder.create(path).map_err(error)
    }

    #[cfg(unix)]
    fn finish_folder(&self, path: &Path, details: &Details) -> Result<(), FileError> {
        File::open(path)
            .and_then(|folder| settle(&folder, details))
            .map_err(error)
    }

    #[cfg(not(unix))]
    fn finish_folder(&self, _: &Path, _: &Details) -> Result<(), FileError> {
        Ok(())
    }

    #[cfg(unix)]
    fn create_link(&self, path: &Path, target: &Path, details: &Details) -> Result<(), FileError> {
        use rustix::fs::{AtFlags, CWD, Timespec, Timestamps, UTIME_OMIT, utimensat};

        std::os::unix::fs::symlink(target, path).map_err(error)?;
        let Some(modified) = details
            .modified
            .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        else {
            return Ok(());
        };
        let times = Timestamps {
            last_access: Timespec {
                tv_sec: 0,
                tv_nsec: UTIME_OMIT,
            },
            last_modification: Timespec {
                tv_sec: modified.as_secs() as _,
                tv_nsec: modified.subsec_nanos() as _,
            },
        };
        utimensat(CWD, path, &times, AtFlags::SYMLINK_NOFOLLOW).map_err(|e| error(e.into()))
    }

    #[cfg(not(unix))]
    fn create_link(&self, _: &Path, _: &Path, _: &Details) -> Result<(), FileError> {
        Err(FileError::Failed)
    }

    fn rename(&self, from: &Path, to: &Path) -> Result<(), FileError> {
        #[cfg(any(target_os = "macos", target_os = "linux"))]
        {
            use rustix::{
                fs::{CWD, RenameFlags, renameat_with},
                io::Errno,
            };

            match renameat_with(CWD, from, CWD, to, RenameFlags::NOREPLACE) {
                Ok(()) => return Ok(()),
                // Some volumes cannot do this in one step.
                Err(e)
                    if [Errno::INVAL, Errno::NOSYS, Errno::NOTSUP, Errno::OPNOTSUPP]
                        .contains(&e) => {}
                Err(e) => return Err(error(e.into())),
            }
        }
        if fs::symlink_metadata(to).is_ok() {
            return Err(FileError::Exists);
        }
        fs::rename(from, to).map_err(error)
    }

    fn replace(&self, from: &Path, to: &Path) -> Result<(), FileError> {
        fs::rename(from, to).map_err(error)
    }

    fn remove(&self, path: &Path) -> Result<(), FileError> {
        fs::remove_file(path).map_err(error)
    }

    fn remove_folder(&self, path: &Path) -> Result<(), FileError> {
        fs::remove_dir(path).map_err(error)
    }
}

impl Source for File {
    fn read(&mut self, buffer: &mut [u8]) -> Result<usize, FileError> {
        Read::read(self, buffer).map_err(error)
    }
}

impl Sink for File {
    fn write(&mut self, bytes: &[u8]) -> Result<(), FileError> {
        self.write_all(bytes).map_err(error)
    }

    fn finish(self: Box<Self>, details: &Details) -> Result<(), FileError> {
        settle(&self, details).map_err(error)
    }
}
