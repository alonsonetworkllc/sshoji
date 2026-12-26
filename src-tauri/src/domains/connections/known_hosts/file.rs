use std::fs::File;
use std::io::{Read, Write};
use std::os::unix::fs::MetadataExt;
use std::path::{Component, Path};

use rustix::fs::{
    AtFlags, Gid, Mode, OFlags, RawMode, fchmod, fchown, fsync, open, openat, renameat, unlinkat,
};
use rustix::io::Errno;

use super::super::{Outcome, TrustError, transport::protected};

const MAX_BYTES: u64 = 256 * 1024;
const NAME: &str = "known_hosts";

fn folder(home: &Path) -> Result<File, Outcome> {
    let flags =
        OFlags::RDONLY | OFlags::DIRECTORY | OFlags::NOFOLLOW | OFlags::NONBLOCK | OFlags::CLOEXEC;
    if !home.is_absolute() {
        return Err(Outcome::HostKey);
    }
    let mut dir = File::from(open("/", flags, Mode::empty()).map_err(|_| Outcome::HostKey)?);
    for component in home.join(".ssh").components() {
        match component {
            Component::RootDir => {}
            Component::Normal(name) => {
                dir = openat(&dir, name, flags, Mode::empty())
                    .map_err(|_| Outcome::HostKey)?
                    .into();
            }
            _ => return Err(Outcome::HostKey),
        }
    }
    if !protected(&dir, 0o022) {
        return Err(Outcome::HostKey);
    }
    Ok(dir)
}

fn entry(dir: &File, flags: OFlags) -> Result<File, Errno> {
    let flags = flags | OFlags::NOFOLLOW | OFlags::NONBLOCK | OFlags::CLOEXEC | OFlags::NOCTTY;
    openat(dir, NAME, flags, Mode::RUSR | Mode::WUSR).map(File::from)
}

/// The size of a regular known_hosts that only this user can write to.
fn safe_size(file: &File) -> Result<u64, Outcome> {
    let meta = file.metadata().map_err(|_| Outcome::HostKey)?;
    if !meta.is_file() || meta.nlink() != 1 || meta.len() > MAX_BYTES || !protected(file, 0o022) {
        return Err(Outcome::HostKey);
    }
    Ok(meta.len())
}

fn contents(file: &File) -> Result<Vec<u8>, Outcome> {
    let mut bytes = Vec::with_capacity(safe_size(file)? as usize);
    file.take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| Outcome::HostKey)?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(Outcome::HostKey);
    }
    safe_size(file)?;
    Ok(bytes)
}

pub(super) fn read(home: &Path) -> Result<Vec<u8>, Outcome> {
    match entry(&folder(home)?, OFlags::RDONLY) {
        Ok(file) => contents(&file),
        Err(Errno::NOENT) => Ok(Vec::new()),
        Err(_) => Err(Outcome::HostKey),
    }
}

pub(super) fn append(home: &Path, text: &[u8]) -> Result<(), Outcome> {
    let flags = OFlags::WRONLY | OFlags::APPEND | OFlags::CREATE;
    let mut file = entry(&folder(home)?, flags).map_err(|_| Outcome::HostKey)?;
    // A longer file would be refused on the next read.
    if safe_size(&file)? + text.len() as u64 > MAX_BYTES {
        return Err(Outcome::HostKey);
    }
    file.write_all(text)
        .and_then(|()| file.sync_all())
        .map_err(|_| Outcome::HostKey)
}

/// Swaps the whole file at once and keeps its permissions, only while it still holds `old`.
pub(super) fn replace(home: &Path, old: &str, new: &str) -> Result<(), TrustError> {
    if new.len() as u64 > MAX_BYTES {
        return Err(TrustError::Failed);
    }
    let dir = folder(home).map_err(|_| TrustError::Failed)?;
    // Opened for writing, so a file made read-only on purpose is not replaced.
    let original = entry(&dir, OFlags::RDWR).map_err(|_| TrustError::Failed)?;
    let meta = original.metadata().map_err(|_| TrustError::Failed)?;
    let name = format!(".sshoji-{}.tmp", uuid::Uuid::new_v4());
    let flags = OFlags::WRONLY | OFlags::CREATE | OFlags::EXCL | OFlags::NOFOLLOW | OFlags::CLOEXEC;
    let mut staged: File = openat(&dir, name.as_str(), flags, Mode::RUSR | Mode::WUSR)
        .map_err(|_| TrustError::Failed)?
        .into();
    let result = (|| {
        let group = staged.metadata().map_err(|_| TrustError::Failed)?.gid();
        if group != meta.gid() {
            fchown(&staged, None, Some(Gid::from_raw(meta.gid())))
                .map_err(|_| TrustError::Failed)?;
        }
        staged
            .write_all(new.as_bytes())
            .map_err(|_| TrustError::Failed)?;
        fchmod(&staged, Mode::from_raw_mode(meta.mode() as RawMode & 0o777))
            .map_err(|_| TrustError::Failed)?;
        staged.sync_all().map_err(|_| TrustError::Failed)?;
        // Another program can edit or replace the file at any time, so look again just before.
        let current = entry(&dir, OFlags::RDONLY).map_err(|_| TrustError::Changed)?;
        let now = current.metadata().map_err(|_| TrustError::Failed)?;
        if (now.dev(), now.ino()) != (meta.dev(), meta.ino())
            || contents(&current).map_err(|_| TrustError::Failed)? != old.as_bytes()
        {
            return Err(TrustError::Changed);
        }
        renameat(&dir, name.as_str(), &dir, NAME).map_err(|_| TrustError::Failed)
    })();
    if result.is_err() {
        let _ = unlinkat(&dir, name.as_str(), AtFlags::empty());
        return result;
    }
    // The new file is already in place. Failing now would wrongly say that nothing changed.
    let _ = fsync(&dir);
    Ok(())
}
