use std::io::{self, ErrorKind, Read};
use std::path::{Component, Path};

use ssh_encoding::Encode;
use ssh_key::{
    Algorithm, Certificate, HashAlg, Kdf, PrivateKey, PublicKey, private::KeypairData,
    public::KeyData,
};
use zeroize::Zeroizing;

use super::types::{KeyEntry, Kind, Reason, Status};
use crate::domains::hosts::Directory;

mod pem;
#[cfg(test)]
mod tests;
mod unlock;
#[cfg(windows)]
mod windows;

pub(crate) use unlock::{Locked, unlock};

const MAX_BYTES: u64 = 256 * 1024;

pub(super) struct Pinned {
    pub(super) dir: Directory,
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

pub(crate) fn inspect(path: &Path, display: String) -> KeyEntry {
    let mut entry = empty(display);
    if let Err(error) = read(path, &mut entry) {
        entry.status = match error.kind() {
            ErrorKind::NotFound => Status::Missing,
            _ => Status::Unreadable,
        };
        entry.reason = Some(match error.kind() {
            ErrorKind::NotFound => Reason::Missing,
            ErrorKind::FileTooLarge => Reason::TooLarge,
            ErrorKind::PermissionDenied => Reason::AccessDenied,
            _ => Reason::Unreadable,
        });
    }
    entry
}

pub(crate) fn empty(display: String) -> KeyEntry {
    KeyEntry {
        path: display,
        kind: Kind::Unknown,
        status: Status::Invalid,
        reason: Some(Reason::Malformed),
        algorithm: None,
        fingerprint: None,
        links: vec![],
    }
}

pub(crate) fn load(path: &Path) -> io::Result<(std::fs::File, Zeroizing<Vec<u8>>)> {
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
    Ok((file, bytes))
}

fn read(path: &Path, entry: &mut KeyEntry) -> io::Result<()> {
    let (file, bytes) = load(path)?;
    if let Ok(text) = std::str::from_utf8(&bytes) {
        let text = text.trim();
        if text.is_empty() {
            entry.reason = Some(Reason::Empty);
        } else {
            classify(text, entry);
        }
    } else {
        entry.reason = Some(Reason::Binary);
    }
    #[cfg(windows)]
    if matches!(entry.kind, Kind::Private) && !windows::private_to_user(&file) {
        entry.status = Status::Unsafe;
    }
    #[cfg(unix)]
    if matches!(entry.kind, Kind::Private) {
        use std::os::unix::fs::MetadataExt;
        let meta = file.metadata()?;
        if meta.mode() & 0o077 != 0 || meta.uid() != rustix::process::geteuid().as_raw() {
            entry.status = Status::Unsafe;
        }
        #[cfg(target_os = "macos")]
        if !crate::domains::hosts::no_grants(&file) {
            entry.status = Status::Unsafe;
        }
    }
    if entry.status == Status::Unsafe {
        entry.reason = Some(Reason::UnsafePermissions);
    }
    Ok(())
}

pub(crate) fn classify(text: &str, entry: &mut KeyEntry) {
    if let Some(label) = text.lines().next().and_then(|line| {
        line.strip_prefix("-----BEGIN ")
            .and_then(|line| line.strip_suffix("-----"))
    }) {
        if !matches!(
            label,
            "OPENSSH PRIVATE KEY"
                | "RSA PRIVATE KEY"
                | "EC PRIVATE KEY"
                | "PRIVATE KEY"
                | "RSA PUBLIC KEY"
                | "PUBLIC KEY"
                | "ENCRYPTED PRIVATE KEY"
        ) {
            entry.reason = Some(Reason::Unsupported);
            return;
        }
        let closing = format!("-----END {label}-----");
        if !text.lines().any(|line| line == closing) {
            entry.reason = Some(Reason::IncompletePem);
            return;
        }
        entry.reason = Some(Reason::MalformedPem);
    }
    if text.starts_with("-----BEGIN OPENSSH PRIVATE KEY-----") {
        if let Ok(key) = PrivateKey::from_openssh(rewrap(text).as_bytes()) {
            match (key.key_data(), key.kdf()) {
                (KeypairData::Encrypted(data), Kdf::Bcrypt { salt, rounds })
                    if !salt.is_empty()
                        && *rounds > 0
                        && encrypted_length(key.public_key().key_data(), data.len()) => {}
                (KeypairData::Encrypted(_), _) => return,
                (_, Kdf::None) => {}
                _ => return,
            }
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

/// The public half of a private or public key file. An encrypted PEM file does not reveal it.
pub(crate) fn public_key(text: &str) -> Option<PublicKey> {
    if text.starts_with("-----BEGIN OPENSSH PRIVATE KEY-----") {
        let key = PrivateKey::from_openssh(rewrap(text).as_bytes()).ok()?;
        return Some(key.public_key().clone());
    }
    if text.starts_with("-----BEGIN ") {
        return pem::public(text).map(PublicKey::from);
    }
    if text.lines().nth(1).is_some() || certificate(text).is_some() {
        return None;
    }
    PublicKey::from_openssh(text)
        .ok()
        .filter(|key| !matches!(key.algorithm(), Algorithm::Other(_)))
}

/// OpenSSH reads any line width, but ssh-key accepts only 70. Go programs such as Pulumi write 64.
fn rewrap(text: &str) -> Zeroizing<String> {
    // Room for the added line breaks, so growing never leaves a copy of the key behind.
    let mut wrapped = Zeroizing::new(String::with_capacity(text.len() * 2));
    let mut width = 0;
    for line in text.lines() {
        if line.starts_with("-----") {
            if width > 0 {
                wrapped.push('\n');
            }
            wrapped.push_str(line);
            wrapped.push('\n');
            width = 0;
            continue;
        }
        for letter in line.chars() {
            if width == 70 {
                wrapped.push('\n');
                width = 0;
            }
            wrapped.push(letter);
            width += 1;
        }
    }
    wrapped
}

// ssh-key checks block alignment. The plaintext must also fit two checkints,
// the encoded public fields, algorithm-specific secret fields and a comment length.
fn encrypted_length(public: &KeyData, len: usize) -> bool {
    let Ok(public_len) = public.encoded_len() else {
        return false;
    };
    let secret_min = match public {
        KeyData::Ed25519(_) => 4 + 64,
        KeyData::Ecdsa(_) | KeyData::Dsa(_) => 4 + 1,
        KeyData::Rsa(rsa) => {
            let Some(n) = rsa.n.as_positive_bytes() else {
                return false;
            };
            // Four mpints: d, iqmp, p, q. Together p and q span at least n.
            4 * 4 + 2 + n.len()
        }
        KeyData::SkEcdsaSha2NistP256(_) | KeyData::SkEd25519(_) => 1 + 4 + 1 + 4,
        _ => return false,
    };
    len >= 8 + public_len + secret_min + 4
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
    entry.reason = None;
    entry.algorithm = Some(key.algorithm().to_string());
    entry.fingerprint = Some(key.fingerprint(HashAlg::Sha256).to_string());
}
