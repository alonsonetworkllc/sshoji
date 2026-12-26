use super::{Outcome, TrustError};
use base64::{
    Engine,
    engine::general_purpose::{STANDARD, STANDARD_NO_PAD},
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use ssh2::{CheckResult, KnownHostFileKind, MethodType, Session};
use std::path::Path;

#[cfg(unix)]
const MAX_BYTES: u64 = 256 * 1024;

/// The key a server presented, as shown to the user before they trust it.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerKey {
    pub address: String,
    pub algorithm: String,
    pub fingerprint: String,
    #[serde(skip)]
    key: Vec<u8>,
}

impl ServerKey {
    /// None when the address or key could not be written as one plain known_hosts entry.
    pub(super) fn new(address: String, key: &[u8]) -> Option<Self> {
        let plain = |byte: u8| byte.is_ascii_alphanumeric() || b".-_:[]".contains(&byte);
        if address.is_empty() || !address.bytes().all(plain) {
            return None;
        }
        let (length, rest) = key.split_first_chunk::<4>()?;
        let algorithm = rest.get(..u32::from_be_bytes(*length) as usize)?;
        if algorithm.is_empty()
            || !algorithm
                .iter()
                .all(|byte| byte.is_ascii_alphanumeric() || b"-@.".contains(byte))
        {
            return None;
        }
        Some(Self {
            address,
            algorithm: String::from_utf8(algorithm.to_vec()).ok()?,
            fingerprint: format!("SHA256:{}", STANDARD_NO_PAD.encode(Sha256::digest(key))),
            key: key.to_vec(),
        })
    }
}

/// How OpenSSH writes a destination. It lowercases names before looking them up.
pub(super) fn address(host: &str, port: u16) -> String {
    let host = host.to_ascii_lowercase();
    if port == 22 {
        host
    } else {
        format!("[{host}]:{port}")
    }
}

fn entries(hosts: &str) -> impl Iterator<Item = &str> {
    hosts
        .lines()
        .map(str::trim_start)
        .filter(|line| !line.is_empty() && !line.starts_with('#'))
}

/// Asks the server for a key type already saved for it, as OpenSSH does. Otherwise a server that
/// also has a newer type would present that one and look as if its key had changed.
pub(super) fn prefer_saved(session: &Session, hosts: &str, address: &str) -> Result<(), Outcome> {
    let mut saved = Vec::new();
    for line in entries(hosts) {
        let mut known = session.known_hosts().map_err(|_| Outcome::HostKey)?;
        known
            .read_str(line, KnownHostFileKind::OpenSSH)
            .map_err(|_| Outcome::HostKey)?;
        // Hashed names can only be compared by the library. No real key equals this one.
        if matches!(known.check(address, b"-"), CheckResult::Mismatch) {
            saved.extend(line.split_whitespace().nth(1));
        }
    }
    if saved.is_empty() {
        return Ok(());
    }
    let mut algorithms = session
        .supported_algs(MethodType::HostKey)
        .map_err(|_| Outcome::Unsupported)?;
    algorithms.sort_by_key(|algorithm| {
        !saved.contains(&match *algorithm {
            "rsa-sha2-256" | "rsa-sha2-512" => "ssh-rsa",
            other => other,
        })
    });
    session
        .method_pref(MethodType::HostKey, &algorithms.join(","))
        .map_err(|_| Outcome::Unsupported)
}

pub(super) fn check(
    session: &Session,
    hosts: &str,
    address: &str,
    key: &[u8],
) -> Result<CheckResult, Outcome> {
    let mut known = session.known_hosts().map_err(|_| Outcome::HostKey)?;
    for line in entries(hosts) {
        known
            .read_str(line, KnownHostFileKind::OpenSSH)
            .map_err(|_| Outcome::HostKey)?;
    }
    // check_port also trusts bare names on nonstandard ports.
    let result = known.check(address, key);
    // libssh2 ignores name patterns, so one of them may already hold another key for this server.
    let pattern = |line: &str| {
        line.split_whitespace()
            .next()
            .is_some_and(|names| names.contains(['*', '?']))
    };
    if matches!(result, CheckResult::NotFound) && entries(hosts).any(pattern) {
        return Err(Outcome::HostKey);
    }
    Ok(result)
}

/// The entries of known_hosts, or nothing when the file does not exist yet.
pub(super) fn load(home: &Path) -> Result<String, Outcome> {
    let hosts = String::from_utf8(read(home)?).map_err(|_| Outcome::HostKey)?;
    if hosts.lines().any(|line| line.trim_start().starts_with('@')) {
        return Err(Outcome::HostKey);
    }
    Ok(hosts)
}

/// Adds one entry. It never changes an existing one, even when that holds another key.
pub(super) fn add(home: &Path, server: &ServerKey) -> Result<(), TrustError> {
    let hosts = load(home).map_err(|_| TrustError::Failed)?;
    let session = Session::new().map_err(|_| TrustError::Failed)?;
    match check(&session, &hosts, &server.address, &server.key) {
        Ok(CheckResult::NotFound) => {}
        Ok(CheckResult::Match) => return Ok(()),
        Ok(CheckResult::Mismatch) => return Err(TrustError::Changed),
        _ => return Err(TrustError::Failed),
    }
    let separator = if hosts.is_empty() || hosts.ends_with('\n') {
        ""
    } else {
        "\n"
    };
    let entry = format!(
        "{separator}{} {} {}\n",
        server.address,
        server.algorithm,
        STANDARD.encode(&server.key)
    );
    append(home, entry.as_bytes()).map_err(|_| TrustError::Failed)
}

#[cfg(unix)]
fn ssh_folder(home: &Path) -> Result<std::fs::File, Outcome> {
    use rustix::fs::{Mode, OFlags, open, openat};
    use std::path::Component;

    let flags =
        OFlags::RDONLY | OFlags::DIRECTORY | OFlags::NOFOLLOW | OFlags::NONBLOCK | OFlags::CLOEXEC;
    if !home.is_absolute() {
        return Err(Outcome::HostKey);
    }
    let mut dir =
        std::fs::File::from(open("/", flags, Mode::empty()).map_err(|_| Outcome::HostKey)?);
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
    Ok(dir)
}

/// The size of a regular known_hosts that only this user can write to.
#[cfg(unix)]
fn safe_size(dir: &std::fs::File, file: &std::fs::File) -> Result<u64, Outcome> {
    use super::transport::protected;
    use std::os::unix::fs::MetadataExt;

    let meta = file.metadata().map_err(|_| Outcome::HostKey)?;
    if !meta.is_file()
        || meta.nlink() != 1
        || meta.len() > MAX_BYTES
        || !protected(dir, 0o022)
        || !protected(file, 0o022)
    {
        return Err(Outcome::HostKey);
    }
    Ok(meta.len())
}

#[cfg(unix)]
fn read(home: &Path) -> Result<Vec<u8>, Outcome> {
    use rustix::fs::{Mode, OFlags, openat};
    use std::io::Read;

    let dir = ssh_folder(home)?;
    if !super::transport::protected(&dir, 0o022) {
        return Err(Outcome::HostKey);
    }
    let flags =
        OFlags::RDONLY | OFlags::NOFOLLOW | OFlags::NONBLOCK | OFlags::CLOEXEC | OFlags::NOCTTY;
    let file: std::fs::File = match openat(&dir, "known_hosts", flags, Mode::empty()) {
        Ok(file) => file.into(),
        Err(rustix::io::Errno::NOENT) => return Ok(Vec::new()),
        Err(_) => return Err(Outcome::HostKey),
    };
    let mut bytes = Vec::with_capacity(safe_size(&dir, &file)? as usize);
    (&file)
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| Outcome::HostKey)?;
    if bytes.len() as u64 > MAX_BYTES {
        return Err(Outcome::HostKey);
    }
    safe_size(&dir, &file)?;
    Ok(bytes)
}

#[cfg(unix)]
fn append(home: &Path, entry: &[u8]) -> Result<(), Outcome> {
    use rustix::fs::{Mode, OFlags, openat};
    use std::io::Write;

    let dir = ssh_folder(home)?;
    if !super::transport::protected(&dir, 0o022) {
        return Err(Outcome::HostKey);
    }
    let flags = OFlags::WRONLY
        | OFlags::APPEND
        | OFlags::CREATE
        | OFlags::NOFOLLOW
        | OFlags::NONBLOCK
        | OFlags::CLOEXEC
        | OFlags::NOCTTY;
    let mut file: std::fs::File = openat(&dir, "known_hosts", flags, Mode::RUSR | Mode::WUSR)
        .map_err(|_| Outcome::HostKey)?
        .into();
    // A longer file would be refused on the next read.
    if safe_size(&dir, &file)? + entry.len() as u64 > MAX_BYTES {
        return Err(Outcome::HostKey);
    }
    file.write_all(entry)
        .and_then(|()| file.sync_all())
        .map_err(|_| Outcome::HostKey)
}

#[cfg(not(unix))]
fn read(_: &Path) -> Result<Vec<u8>, Outcome> {
    Err(Outcome::HostKey)
}

#[cfg(not(unix))]
fn append(_: &Path, _: &[u8]) -> Result<(), Outcome> {
    Err(Outcome::HostKey)
}
