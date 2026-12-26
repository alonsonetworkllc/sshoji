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
mod file;
#[cfg(not(unix))]
mod file {
    use super::{Outcome, Path, TrustError};

    pub(super) fn read(_: &Path) -> Result<Vec<u8>, Outcome> {
        Err(Outcome::HostKey)
    }

    pub(super) fn append(_: &Path, _: &[u8]) -> Result<(), Outcome> {
        Err(Outcome::HostKey)
    }

    pub(super) fn replace(_: &Path, _: &str, _: &str) -> Result<(), TrustError> {
        Err(TrustError::Failed)
    }
}

/// The key a server presented, as shown to the user before they trust it.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerKey {
    pub address: String,
    pub algorithm: String,
    pub fingerprint: String,
    #[serde(skip)]
    key: Vec<u8>,
    /// Write the address as a hash, as HashKnownHosts asks.
    #[serde(skip)]
    pub(super) hashed: bool,
}

/// A key that differs from the one known_hosts holds for the server.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangedKey {
    #[serde(flatten)]
    pub server: ServerKey,
    /// The keys that a replacement removes for this address.
    pub saved: Vec<ServerKey>,
    /// The lines holding them, to notice an edit made during the review.
    #[serde(skip)]
    pub(super) lines: Vec<String>,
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
            hashed: false,
        })
    }

    /// The known_hosts line for this server.
    fn entry(&self, hashed: bool) -> Option<String> {
        let name = if hashed {
            hash(&self.address).ok()?
        } else {
            self.address.clone()
        };
        let key = STANDARD.encode(&self.key);
        Some(format!("{name} {} {key}\n", self.algorithm))
    }
}

/// The form ssh-keygen -H writes: `|1|salt|HMAC-SHA1`.
fn hash(address: &str) -> Result<String, openssl::error::ErrorStack> {
    use openssl::{hash::MessageDigest, pkey::PKey, rand::rand_bytes, sign::Signer};

    let mut salt = [0; 20];
    rand_bytes(&mut salt)?;
    let key = PKey::hmac(&salt)?;
    let mut signer = Signer::new(MessageDigest::sha1(), &key)?;
    let sum = signer.sign_oneshot_to_vec(address.as_bytes())?;
    Ok(format!(
        "|1|{}|{}",
        STANDARD.encode(salt),
        STANDARD.encode(sum)
    ))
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

/// Whether one line of known_hosts holds a key for this address.
fn names(session: &Session, line: &str, address: &str) -> Result<bool, Outcome> {
    let mut known = session.known_hosts().map_err(|_| Outcome::HostKey)?;
    known
        .read_str(line, KnownHostFileKind::OpenSSH)
        .map_err(|_| Outcome::HostKey)?;
    // Hashed names can only be compared by the library. No real key equals this one.
    Ok(matches!(known.check(address, b"-"), CheckResult::Mismatch))
}

/// Asks the server for a key type already saved for it, as OpenSSH does. Otherwise a server that
/// also has a newer type would present that one and look as if its key had changed.
pub(super) fn prefer_saved(session: &Session, hosts: &str, address: &str) -> Result<(), Outcome> {
    let mut saved = Vec::new();
    for line in entries(hosts) {
        if names(session, line, address)? {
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
    let hosts = String::from_utf8(file::read(home)?).map_err(|_| Outcome::HostKey)?;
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
    let entry = server.entry(server.hashed).ok_or(TrustError::Failed)?;
    let text = format!("{}{entry}", separator(&hosts));
    file::append(home, text.as_bytes()).map_err(|_| TrustError::Failed)
}

/// The last line may lack its newline when the file was edited by hand.
fn separator(hosts: &str) -> &'static str {
    if hosts.is_empty() || hosts.ends_with('\n') {
        ""
    } else {
        "\n"
    }
}

/// The entries that hold another key for this server. A server can have one key of each type, so
/// other types only count when none has the type it presented.
fn conflicts<'a>(
    session: &Session,
    hosts: &'a str,
    server: &ServerKey,
) -> Result<Vec<&'a str>, Outcome> {
    let mut lines = Vec::new();
    for line in entries(hosts) {
        if names(session, line, &server.address)? {
            lines.push(line);
        }
    }
    let same = |line: &&str| line.split_whitespace().nth(1) == Some(&server.algorithm);
    if lines.iter().any(same) {
        lines.retain(same);
    }
    Ok(lines)
}

/// What the user must review before `server` can replace the keys saved for its address.
pub(super) fn changed(
    session: &Session,
    hosts: &str,
    server: ServerKey,
) -> Result<ChangedKey, Outcome> {
    let lines = conflicts(session, hosts, &server)?;
    let mut saved: Vec<ServerKey> = Vec::new();
    for line in &lines {
        let key = line
            .split_whitespace()
            .nth(2)
            .and_then(|key| STANDARD.decode(key).ok())
            .and_then(|key| ServerKey::new(server.address.clone(), &key))
            .ok_or(Outcome::HostKey)?;
        if !saved.iter().any(|other| other.key == key.key) {
            saved.push(key);
        }
    }
    Ok(ChangedKey {
        lines: lines.into_iter().map(String::from).collect(),
        server,
        saved,
    })
}

/// Replaces the reviewed entries of one server. Every other line and name stays as it was.
pub(super) fn replace(
    home: &Path,
    server: &ServerKey,
    reviewed: &[String],
) -> Result<(), TrustError> {
    let hosts = load(home).map_err(|_| TrustError::Failed)?;
    let session = Session::new().map_err(|_| TrustError::Failed)?;
    match check(&session, &hosts, &server.address, &server.key) {
        Ok(CheckResult::Mismatch) => {}
        Ok(CheckResult::Match) => return Ok(()),
        Ok(CheckResult::NotFound) => return Err(TrustError::Changed),
        _ => return Err(TrustError::Failed),
    }
    if conflicts(&session, &hosts, server).map_err(|_| TrustError::Failed)? != reviewed {
        return Err(TrustError::Changed);
    }
    let mut text = String::with_capacity(hosts.len() + 1024);
    let mut hashed = server.hashed;
    for line in hosts.split_inclusive('\n') {
        let indent = line.len() - line.trim_start().len();
        let entry = line[indent..].trim_end_matches(['\r', '\n']);
        if !reviewed.iter().any(|reviewed| reviewed == entry) {
            text.push_str(line);
            continue;
        }
        let end = entry.find([' ', '\t']).ok_or(TrustError::Failed)?;
        let (list, key) = entry.split_at(end);
        let mut kept = Vec::new();
        for name in list.split(',') {
            if !names(&session, &format!("{name}{key}"), &server.address)
                .map_err(|_| TrustError::Failed)?
            {
                kept.push(name);
            }
        }
        if kept.is_empty() {
            hashed |= list.starts_with('|');
            continue;
        }
        text.push_str(&line[..indent]);
        text.push_str(&kept.join(","));
        text.push_str(&line[indent + end..]);
    }
    let entry = server.entry(hashed).ok_or(TrustError::Failed)?;
    text.push_str(separator(&text));
    text.push_str(&entry);
    if !matches!(
        check(&session, &text, &server.address, &server.key),
        Ok(CheckResult::Match)
    ) {
        return Err(TrustError::Failed);
    }
    file::replace(home, &hosts, &text)
}
