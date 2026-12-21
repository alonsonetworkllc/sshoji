use std::ffi::OsStr;
use std::fs::{self, File};
use std::io::{self, ErrorKind};
use std::os::windows::fs::{MetadataExt, OpenOptionsExt};
use std::path::{Path, PathBuf};

use windows_sys::Win32::Storage::FileSystem::{
    FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAG_BACKUP_SEMANTICS, FILE_FLAG_OPEN_REPARSE_POINT,
    FILE_SHARE_READ,
};

use super::FileId;

pub(crate) struct Directory {
    path: PathBuf,
    _guard: File,
}

fn open(path: &Path, directory: bool) -> io::Result<File> {
    // Deny rename and reparse-point changes while descendants are in use.
    let handle = File::options()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | FILE_FLAG_BACKUP_SEMANTICS)
        .open(path)?;
    let meta = handle.metadata()?;
    if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
        return Err(ErrorKind::PermissionDenied.into());
    }
    if directory && !meta.is_dir() {
        return Err(ErrorKind::NotADirectory.into());
    }
    if !directory && !meta.is_file() {
        return Err(ErrorKind::PermissionDenied.into());
    }
    Ok(handle)
}

impl Directory {
    pub(crate) fn open(path: &Path) -> io::Result<Self> {
        Ok(Self {
            path: path.to_owned(),
            _guard: open(path, true)?,
        })
    }

    fn path_for(&self, name: &OsStr) -> io::Result<PathBuf> {
        let name = name.to_str().ok_or(ErrorKind::InvalidInput)?;
        let stem = name
            .split('.')
            .next()
            .unwrap_or_default()
            .trim_end()
            .to_ascii_uppercase();
        let device = stem
            .strip_prefix("COM")
            .or_else(|| stem.strip_prefix("LPT"));
        if name.contains(':')
            || name.ends_with(['.', ' '])
            || matches!(
                stem.as_str(),
                "CON" | "AUX" | "NUL" | "PRN" | "CONIN$" | "CONOUT$"
            )
            || matches!(
                device,
                Some("0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³")
            )
        {
            return Err(ErrorKind::PermissionDenied.into());
        }
        Ok(self.path.join(name))
    }

    pub(crate) fn child(&self, name: &OsStr) -> io::Result<Self> {
        Self::open(&self.path_for(name)?)
    }

    pub(crate) fn file(&self, name: &OsStr) -> io::Result<(File, FileId)> {
        let file = open(&self.path_for(name)?, false)?;
        let info = winapi_util::file::information(&file)?;
        if info.number_of_links() != 1 {
            return Err(ErrorKind::PermissionDenied.into());
        }
        Ok((file, (info.volume_serial_number(), info.file_index())))
    }

    pub(crate) fn entries(&self, mut visit: impl FnMut(&str) -> io::Result<()>) -> io::Result<()> {
        for entry in fs::read_dir(&self.path)? {
            let name = entry?.file_name();
            visit(name.to_str().ok_or(ErrorKind::InvalidData)?)?;
        }
        Ok(())
    }
}
