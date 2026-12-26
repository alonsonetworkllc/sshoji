use std::ffi::OsStr;
use std::fs::{File, Metadata, TryLockError};
use std::io::{self, ErrorKind, Read, Write};
use std::os::unix::fs::{FileExt, MetadataExt};
use std::path::{Component, Path};

use rustix::fs::{
    AtFlags, Mode, OFlags, RenameFlags, fstat, fsync, mkdirat, openat, renameat_with, statat,
    unlinkat,
};
use rustix::io::Errno;
use rustix::process::geteuid;
use uuid::Uuid;

use super::super::{BYTE_LIMIT, Directory, FileId, decode};
use super::EditError::{BackupUnavailable, Stale, Unsafe, WriteFailed};
use super::{EditError, Source};
use crate::domains::Locked;

#[cfg(any(target_os = "macos", target_os = "linux"))]
pub(crate) mod private;

const BACKUPS: &str = "~/.sshoji/backups/";

fn path_error(error: io::Error) -> EditError {
    match error.kind() {
        ErrorKind::NotFound | ErrorKind::UnexpectedEof => Stale,
        _ => Unsafe,
    }
}

fn id(file: &File) -> Result<FileId, EditError> {
    let meta = file.metadata().map_err(path_error)?;
    Ok((meta.dev(), meta.ino()))
}

fn protected(file: &File, private: bool) -> Result<Metadata, EditError> {
    let meta = file.metadata().map_err(path_error)?;
    let required = if meta.is_dir() { 0o700 } else { 0o600 };
    let mask = if private { 0o7777 } else { required | 0o022 };
    if meta.uid() != geteuid().as_raw() || meta.mode() & mask != required {
        return Err(Unsafe);
    }
    #[cfg(target_os = "macos")]
    if !super::macos::no_grants(file) {
        return Err(Unsafe);
    }
    Ok(meta)
}

fn open_home(home: &Path) -> Result<Directory, EditError> {
    if !home.is_absolute() {
        return Err(Unsafe);
    }
    let dir = Directory::open(home).map_err(path_error)?;
    protected(&dir.0, false)?;
    Ok(dir)
}

fn child(
    parent: &Directory,
    name: &str,
    create: bool,
    private: bool,
) -> Result<Option<Directory>, EditError> {
    let (dir, private) = match parent.child(name.as_ref()) {
        Ok(dir) => (dir, private),
        Err(error) if error.kind() == ErrorKind::NotFound => {
            if !create {
                return Ok(None);
            }
            mkdirat(&parent.0, name, Mode::RWXU).map_err(|error| match error {
                Errno::EXIST => Stale,
                _ => WriteFailed,
            })?;
            let dir = parent.child(name.as_ref()).map_err(path_error)?;
            fsync(&parent.0).map_err(|_| WriteFailed)?;
            (dir, true)
        }
        Err(_) => return Err(Unsafe),
    };
    protected(&dir.0, private)?;
    Ok(Some(dir))
}

fn backups(home: &Directory, create: bool) -> Result<Option<Directory>, EditError> {
    let Some(app) = child(home, ".sshoji", create, true)? else {
        return Ok(None);
    };
    child(&app, "backups", create, true)
}

/// Turn a host alias into one safe folder name, such as `*.corp` into `_.corp`.
fn folder(alias: &str) -> String {
    if alias == "*" {
        return "all-hosts".to_owned();
    }
    let name: String = alias
        .chars()
        .take(60)
        .map(|c| match c {
            '.' | '-' | '_' | '@' => c,
            c if c.is_alphanumeric() => c,
            _ => '_',
        })
        .collect();
    match name.strip_prefix('.') {
        Some(rest) => format!("_{rest}"),
        None if name.is_empty() => "_".to_owned(),
        None => name,
    }
}

fn next_copy(dir: &Directory) -> Result<String, EditError> {
    let mut last = 0_u64;
    dir.entries(|name| {
        let number = name.strip_suffix(".conf").and_then(|n| n.parse().ok());
        last = last.max(number.unwrap_or(0));
        Ok(())
    })
    .map_err(|_| Unsafe)?;
    let next = last.checked_add(1).ok_or(WriteFailed)?;
    Ok(format!("{next}.conf"))
}

fn target(home: &Directory, source: &Source, create: bool) -> Result<Option<Directory>, EditError> {
    let parent = source.path.parent().ok_or(Unsafe)?;
    if (source.id.is_none() && source.path != Path::new("config"))
        || parent
            .components()
            .any(|c| !matches!(c, Component::Normal(_)))
    {
        return Err(Unsafe);
    }
    let Some(mut dir) = child(home, ".ssh", create && source.id.is_none(), false)? else {
        return if source.id.is_none() {
            Ok(None)
        } else {
            Err(Stale)
        };
    };
    for name in parent {
        dir = dir.child(name).map_err(path_error)?;
        protected(&dir.0, false)?;
    }
    Ok(Some(dir))
}

fn named_file(
    dir: &Directory,
    name: &OsStr,
    expected: Option<FileId>,
    text: &str,
    private: bool,
) -> Result<Option<File>, EditError> {
    let (file, actual) = match dir.file(name) {
        Err(error) if error.kind() == ErrorKind::NotFound && expected.is_none() => return Ok(None),
        result => result.map_err(path_error)?,
    };
    if Some(actual) != expected || protected(&file, private)?.len() != text.len() as u64 {
        return Err(Stale);
    }
    Ok(Some(file))
}

fn verify_bytes(file: &File, text: &str) -> Result<(), EditError> {
    let mut buf = [0; 8192];
    let mut offset = 0;
    for chunk in text.as_bytes().chunks(buf.len()) {
        let bytes = &mut buf[..chunk.len()];
        file.read_exact_at(bytes, offset).map_err(path_error)?;
        if bytes != chunk {
            return Err(Stale);
        }
        offset += chunk.len() as u64;
    }
    Ok(())
}

/// Validate the source and existing backup ancestors without creating anything.
pub fn check(home: &Path, source: &Source) -> Result<(), EditError> {
    let home = open_home(home)?;
    let name = source.path.file_name().ok_or(Unsafe)?;
    if let Some(dir) = target(&home, source, false)?
        && let Some(file) = named_file(&dir, name, source.id, &source.text, false)?
    {
        verify_bytes(&file, &source.text)?;
    }
    if source.id.is_some() {
        backups(&home, false)?;
    }
    Ok(())
}

/// Read one recorded copy, refusing links and anything another user could have changed.
pub fn read_copy(home: &Path, label: &str) -> Result<String, EditError> {
    let (folder, name) = label
        .strip_prefix(BACKUPS)
        .and_then(|path| path.split_once('/'))
        .filter(|(_, name)| !name.contains('/'))
        .ok_or(BackupUnavailable)?;
    let read = || {
        let copies = backups(&open_home(home)?, false)?.ok_or(Stale)?;
        let copies = child(&copies, folder, false, true)?.ok_or(Stale)?;
        let (file, _) = copies.file(name.as_ref()).map_err(path_error)?;
        protected(&file, true)?;
        let mut bytes = Vec::new();
        file.take(BYTE_LIMIT as u64 + 1)
            .read_to_end(&mut bytes)
            .map_err(path_error)?;
        Ok::<_, EditError>(bytes)
    };
    read()
        .ok()
        .filter(|bytes| bytes.len() <= BYTE_LIMIT)
        .and_then(decode)
        .ok_or(BackupUnavailable)
}

struct Pending {
    dir: Directory,
    name: String,
    file: File,
    keep: bool,
}

impl Pending {
    fn create(dir: Directory, name: String, text: &str) -> Result<Self, EditError> {
        let flags =
            OFlags::RDWR | OFlags::CREATE | OFlags::EXCL | OFlags::NOFOLLOW | OFlags::CLOEXEC;
        let fd = openat(&dir.0, name.as_str(), flags, Mode::RUSR | Mode::WUSR)
            .map_err(|_| WriteFailed)?;
        let mut pending = Self {
            dir,
            name,
            file: File::from(fd),
            keep: false,
        };
        let meta = protected(&pending.file, true)?;
        if !meta.is_file() || meta.nlink() != 1 {
            return Err(Unsafe);
        }
        pending
            .file
            .write_all(text.as_bytes())
            .map_err(|_| WriteFailed)?;
        pending.file.sync_all().map_err(|_| WriteFailed)?;
        Ok(pending)
    }

    fn verify(&self, current: &Directory, text: &str) -> Result<(), EditError> {
        if id(&self.dir.0)? != id(&current.0)? {
            return Err(Stale);
        }
        named_file(
            current,
            self.name.as_ref(),
            Some(id(&self.file)?),
            text,
            true,
        )?;
        Ok(())
    }
}

impl Drop for Pending {
    fn drop(&mut self) {
        if !self.keep
            && let Ok(ours) = fstat(&self.file)
            && let Ok(named) = statat(&self.dir.0, self.name.as_str(), AtFlags::SYMLINK_NOFOLLOW)
            && (ours.st_dev, ours.st_ino) == (named.st_dev, named.st_ino)
        {
            let _ = unlinkat(&self.dir.0, self.name.as_str(), AtFlags::empty());
        }
    }
}

/// Commit one reviewed source, returning the location of its private original.
/// No text removes the file. `record` learns that location before the source changes and can refuse.
pub fn replace(
    home: &Path,
    source: &Source,
    alias: &str,
    text: Option<&str>,
    record: impl FnOnce(Option<&str>) -> Result<(), EditError>,
) -> Result<Option<String>, EditError> {
    let folder = folder(alias);
    let root = open_home(home)?;
    let name = source.path.file_name().ok_or(Unsafe)?;
    let dir = target(&root, source, true)?.ok_or(Stale)?;
    let original = named_file(&dir, name, source.id, &source.text, false)?
        .map(Locked::new)
        .transpose()
        .map_err(|error| match error {
            TryLockError::WouldBlock => Stale,
            TryLockError::Error(_) => WriteFailed,
        })?;
    let mut backup = if let Some(file) = &original {
        verify_bytes(file, &source.text)?;
        let copies = backups(&root, true)?.ok_or(WriteFailed)?;
        let copies = child(&copies, &folder, true, true)?.ok_or(WriteFailed)?;
        let name = next_copy(&copies)?;
        let copy = Pending::create(copies, name, &source.text)?;
        fsync(&copy.dir.0).map_err(|_| WriteFailed)?;
        Some(copy)
    } else {
        None
    };
    let mut staged = text
        .map(|text| {
            Pending::create(dir, format!(".sshoji-{}.tmp", Uuid::new_v4()), text)
                .map(|staged| (staged, text))
        })
        .transpose()?;
    let label = backup
        .as_ref()
        .map(|copy| format!("{BACKUPS}{folder}/{}", copy.name));
    record(label.as_deref())?;

    if let Some(copy) = &backup {
        verify_bytes(&copy.file, &source.text)?;
    }
    if let Some((staged, text)) = &staged {
        verify_bytes(&staged.file, text)?;
    }
    if let Some(file) = &original {
        verify_bytes(file, &source.text)?;
    }

    // Pinned directories can move. Reopen from home before committing by descriptor.
    let current = open_home(home)?;
    if let Some(copy) = &backup {
        let copies = backups(&current, false)?.ok_or(Stale)?;
        let copies = child(&copies, &folder, false, true)?.ok_or(Stale)?;
        copy.verify(&copies, &source.text)?;
    }
    let parent = target(&current, source, false)?.ok_or(Stale)?;
    if let Some((staged, text)) = &staged {
        staged.verify(&parent, text)?;
    }
    named_file(&parent, name, source.id, &source.text, false)?;
    let failed = |error| match error {
        Errno::EXIST | Errno::NOENT => Stale,
        _ => WriteFailed,
    };
    if let Some((staged, _)) = &mut staged {
        let flags = if source.id.is_none() {
            RenameFlags::NOREPLACE
        } else {
            RenameFlags::empty()
        };
        let fd = &staged.dir.0;
        renameat_with(fd, staged.name.as_str(), fd, name, flags).map_err(failed)?;
        staged.keep = true;
    } else {
        unlinkat(&parent.0, name, AtFlags::empty()).map_err(failed)?;
    }
    if let Some(copy) = &mut backup {
        copy.keep = true;
    }
    Ok(label)
}
