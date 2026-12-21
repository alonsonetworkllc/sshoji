use std::io::{self, ErrorKind, Read};
use std::path::{Component, Path};

use ssh_key::{Certificate, HashAlg, PrivateKey, PublicKey, public::KeyData};
use zeroize::Zeroizing;

use super::types::{KeyEntry, Kind, Status};
use crate::domains::hosts::Directory;

mod pem;
#[cfg(test)]
mod tests;
#[cfg(windows)]
mod windows;

const MAX_BYTES: u64 = 256 * 1024;

pub(super) struct Pinned {
    dir: Directory,
    #[cfg(windows)]
    _parents: Vec<Directory>,
}

impl Pinned {
    pub(super) fn entries(&self, visit: impl FnMut(&str) -> io::Result<()>) -> io::Result<()> {
        self.dir.entries(visit)
    }
}

pub(super) fn directory(path: &Path) -> io::Result<Pinned> {
    if !path.is_absolute() {
        return Err(ErrorKind::InvalidInput.into());
    }
    let root = path.ancestors().last().ok_or(ErrorKind::InvalidInput)?;
    #[cfg(windows)]
    if !matches!(root.components().next(), Some(Component::Prefix(p)) if matches!(p.kind(), std::path::Prefix::Disk(_) | std::path::Prefix::VerbatimDisk(_)))
    {
        return Err(ErrorKind::PermissionDenied.into());
    }
    let mut dir = Directory::open(root)?;
    #[cfg(windows)]
    let mut parents = Vec::new();
    for part in path.components().skip(root.components().count()) {
        let Component::Normal(name) = part else {
            return Err(ErrorKind::PermissionDenied.into());
        };
        let child = dir.child(name)?;
        #[cfg(windows)]
        parents.push(dir);
        dir = child;
    }
    Ok(Pinned {
        dir,
        #[cfg(windows)]
        _parents: parents,
    })
}

pub(super) fn inspect(path: &Path, display: String) -> KeyEntry {
    let mut entry = KeyEntry {
        path: display,
        kind: Kind::Unknown,
        status: Status::Invalid,
        algorithm: None,
        fingerprint: None,
        links: vec![],
    };
    if let Err(error) = read(path, &mut entry) {
        entry.status = match error.kind() {
            ErrorKind::NotFound => Status::Missing,
            _ => Status::Unreadable,
        };
    }
    entry
}

fn read(path: &Path, entry: &mut KeyEntry) -> io::Result<()> {
    let parent = directory(path.parent().ok_or(ErrorKind::InvalidInput)?)?;
    let (file, _) = parent
        .dir
        .file(path.file_name().ok_or(ErrorKind::InvalidInput)?)?;
    let meta = file.metadata()?;
    if meta.len() > MAX_BYTES {
        return Err(ErrorKind::FileTooLarge.into());
    }
    let mut bytes = Zeroizing::new(Vec::with_capacity(meta.len() as usize + 1));
    (&file).take(MAX_BYTES + 1).read_to_end(&mut bytes)?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(ErrorKind::FileTooLarge.into());
    }
    if let Ok(text) = std::str::from_utf8(&bytes) {
        classify(text.trim(), entry);
    }
    #[cfg(windows)]
    if matches!(entry.kind, Kind::Private) && !windows::private_to_user(&file) {
        entry.status = Status::Unsafe;
    }
    #[cfg(unix)]
    if matches!(entry.kind, Kind::Private) {
        use std::os::unix::fs::MetadataExt;
        if meta.mode() & 0o077 != 0 || meta.uid() != rustix::process::geteuid().as_raw() {
            entry.status = Status::Unsafe;
        }
    }
    Ok(())
}

fn classify(text: &str, entry: &mut KeyEntry) {
    if text.starts_with("-----BEGIN OPENSSH PRIVATE KEY-----") {
        if let Ok(key) = PrivateKey::from_openssh(text) {
            describe(entry, Kind::Private, key.public_key().key_data());
            if key.is_encrypted() {
                entry.status = Status::Locked;
            }
        }
    } else if text.starts_with("-----BEGIN ") {
        pem::classify(text, entry);
    } else if text.lines().nth(1).is_none() {
        if let Some(cert) = certificate(text) {
            describe(entry, Kind::Certificate, cert.public_key());
        } else if let Ok(key) = PublicKey::from_openssh(text) {
            describe(entry, Kind::Public, key.key_data());
        }
    }
}

fn certificate(text: &str) -> Option<Certificate> {
    use base64::{Engine, engine::general_purpose::STANDARD};

    match Certificate::from_openssh(text) {
        Ok(cert) => return Some(cert),
        Err(ssh_key::Error::Time) => (),
        Err(_) => return None,
    }
    // OpenSSH uses u64::MAX for forever. ssh-key requires a representable
    // timestamp; normalize only for extracting the subject, never validation.
    let mut fields = text.split_whitespace();
    let algorithm = fields.next()?;
    let mut bytes = STANDARD.decode(fields.next()?).ok()?;
    let index = bytes.windows(8).position(|w| w == u64::MAX.to_be_bytes())?;
    bytes[index..index + 8].fill(0);
    let cert = Certificate::from_bytes(&bytes).ok()?;
    (cert.valid_before() == 0 && cert.algorithm().to_certificate_type() == algorithm)
        .then_some(cert)
}

fn describe(entry: &mut KeyEntry, kind: Kind, key: &KeyData) {
    entry.kind = kind;
    entry.status = Status::Available;
    entry.algorithm = Some(key.algorithm().to_string());
    entry.fingerprint = Some(key.fingerprint(HashAlg::Sha256).to_string());
}
