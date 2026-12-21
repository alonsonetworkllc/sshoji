use std::collections::HashMap;
use std::io::ErrorKind;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use sha2::{Digest, Sha256};
use uuid::Uuid;

use super::ImportResult;
use crate::domains::{
    hosts::{private, types::EditError},
    keys::{probe, types::Kind, use_cases::inventory::display},
};
use Status::*;

#[cfg(test)]
#[path = "tests.rs"]
mod tests;

#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Status {
    Imported,
    Duplicate,
    Reused,
    Collision,
    Invalid,
    Unsupported,
    Unreadable,
    Unsafe,
    Failed,
    Changed,
    Unavailable,
}

const TTL: Duration = Duration::from_secs(600);

#[derive(Clone, Copy, PartialEq)]
struct Snapshot {
    identity: (u64, u64),
    digest: [u8; 32],
}

struct Grant {
    source: PathBuf,
    snapshot: Snapshot,
    reuse_name: Option<String>,
    created: Instant,
}

#[derive(Default)]
pub struct Imports(Mutex<HashMap<String, Grant>>);

impl Imports {
    /// Start only from a native picker or a native drop, never a webview path.
    pub fn start(&self, home: &Path, source: &Path) -> ImportResult {
        let name = source.file_name().and_then(|s| s.to_str());
        self.run(home, source, name, None)
    }

    /// Consume a single conflict grant and revalidate both files before reuse.
    pub fn resolve(&self, home: &Path, id: &str, name: Option<&str>) -> ImportResult {
        let grant = self.0.lock().ok().and_then(|mut grants| grants.remove(id));
        let Some(grant) = grant.filter(|g| g.created.elapsed() < TTL) else {
            return ImportResult {
                status: Changed,
                ..ImportResult::unavailable(Path::new(""))
            };
        };
        self.run(home, &grant.source, name, Some(&grant))
    }

    fn run(
        &self,
        home: &Path,
        source: &Path,
        name: Option<&str>,
        grant: Option<&Grant>,
    ) -> ImportResult {
        let mut result = ImportResult {
            source: display(home, source).unwrap_or_else(|| source.to_string_lossy().into_owned()),
            destination: None,
            id: None,
            status: Failed,
            fingerprint: None,
        };
        result.status = self
            .copy(home, source, name, grant, &mut result)
            .unwrap_or_else(|s| s);
        result
    }

    fn copy(
        &self,
        home: &Path,
        source: &Path,
        name: Option<&str>,
        grant: Option<&Grant>,
        result: &mut ImportResult,
    ) -> Result<Status, Status> {
        let reuse = name.is_none() && grant.is_some();
        let name = match (name, grant) {
            (None, Some(g)) => Some(g.reuse_name.as_deref().ok_or(Changed)?),
            _ => name.filter(|name| safe_name(name)),
        };
        let (file, bytes) = probe::load(source).map_err(|error| match error.kind() {
            _ if grant.is_some() => Changed,
            ErrorKind::PermissionDenied => Unsafe,
            ErrorKind::FileTooLarge => Invalid,
            _ => Unreadable,
        })?;
        let metadata = file.metadata().map_err(|_| Unreadable)?;
        let snapshot = std::cell::LazyCell::new(|| Snapshot {
            identity: (metadata.dev(), metadata.ino()),
            digest: Sha256::digest(bytes.as_slice()).into(),
        });
        if grant.is_some_and(|g| g.snapshot != *snapshot) {
            return Err(Changed);
        }
        let text = std::str::from_utf8(&bytes).map_err(|_| Invalid)?;
        let mut entry = probe::empty(String::new());
        probe::classify(text.trim(), &mut entry);
        match entry.kind {
            Kind::Unknown => return Err(Invalid),
            Kind::Private if entry.fingerprint.is_some() => result.fingerprint = entry.fingerprint,
            _ => return Err(Unsupported),
        }
        let root = || {
            probe::directory(home)
                .map(|p| p.dir)
                .map_err(|_| EditError::Unsafe)
        };
        let (status, reuse_name) = if let Some(name) = name {
            result.destination = Some(format!("~/.ssh/{name}"));
            let existing =
                private::existing(root().map_err(write_error)?, name, text).map_err(write_error)?;
            match existing {
                Some(true) if reuse => return Ok(Reused),
                _ if reuse => return Err(Changed),
                Some(true) => (Duplicate, Some(name.to_owned())),
                Some(false) => (Collision, None),
                None => {
                    private::create(root, [(name, text)]).map_err(write_error)?;
                    return Ok(Imported);
                }
            }
        } else {
            (Unsafe, None)
        };
        let mut grants = self.0.lock().map_err(|_| Failed)?;
        grants.retain(|_, g| g.created.elapsed() < TTL);
        if grants.len() >= 1024 {
            return Err(Failed);
        }
        let id = Uuid::new_v4().to_string();
        grants.insert(
            id.clone(),
            Grant {
                source: source.to_owned(),
                snapshot: *snapshot,
                reuse_name,
                created: Instant::now(),
            },
        );
        result.id = Some(id);
        Ok(status)
    }
}

fn write_error(error: EditError) -> Status {
    match error {
        EditError::Unsafe => Unsafe,
        EditError::Stale => Changed,
        _ => Failed,
    }
}

pub(in crate::domains::keys::use_cases) fn safe_name(name: &str) -> bool {
    !name.is_empty()
        && name.len() <= 255
        && !name.starts_with(['.', '-'])
        && !name.ends_with([' ', '.'])
        && !name.starts_with(' ')
        && name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"._- ".contains(&b))
        && ![
            "config",
            "authorized_keys",
            "authorized_keys2",
            "known_hosts",
            "known_hosts2",
            "environment",
            "rc",
            "authorized_principals",
        ]
        .iter()
        .any(|s| name.eq_ignore_ascii_case(s))
}
