use std::ffi::OsStr;
use std::fs::File;
use std::io::{self, ErrorKind};
use std::os::unix::fs::MetadataExt;
use std::path::Path;

use rustix::fs::{AtFlags, Dir, FileType, Mode, OFlags, open, openat, statat};

use super::FileId;

pub(crate) struct Directory(pub(super) File);

const READ: OFlags = OFlags::RDONLY
    .union(OFlags::NOFOLLOW)
    .union(OFlags::NONBLOCK)
    .union(OFlags::CLOEXEC);

impl Directory {
    pub(crate) fn open(path: &Path) -> io::Result<Self> {
        Ok(Self(
            open(path, READ | OFlags::DIRECTORY, Mode::empty())?.into(),
        ))
    }

    pub(crate) fn child(&self, name: &OsStr) -> io::Result<Self> {
        let stat = statat(&self.0, name, AtFlags::SYMLINK_NOFOLLOW)?;
        if FileType::from_raw_mode(stat.st_mode).is_symlink() {
            return Err(ErrorKind::PermissionDenied.into());
        }
        let fd = openat(&self.0, name, READ | OFlags::DIRECTORY, Mode::empty())?;
        Ok(Self(fd.into()))
    }

    pub(crate) fn file(&self, name: &OsStr) -> io::Result<(File, FileId)> {
        let stat = statat(&self.0, name, AtFlags::SYMLINK_NOFOLLOW)?;
        if !FileType::from_raw_mode(stat.st_mode).is_file() || stat.st_nlink != 1 {
            return Err(ErrorKind::PermissionDenied.into());
        }
        let file = File::from(openat(&self.0, name, READ | OFlags::NOCTTY, Mode::empty())?);
        let metadata = file.metadata()?;
        if !metadata.is_file() || metadata.nlink() != 1 {
            return Err(ErrorKind::PermissionDenied.into());
        }
        Ok((file, (metadata.dev(), metadata.ino())))
    }

    pub(crate) fn entries(&self, mut visit: impl FnMut(&str) -> io::Result<()>) -> io::Result<()> {
        for entry in Dir::read_from(&self.0)? {
            let entry = entry?;
            let name = entry
                .file_name()
                .to_str()
                .map_err(|_| ErrorKind::InvalidData)?;
            visit(name)?;
        }
        Ok(())
    }
}
