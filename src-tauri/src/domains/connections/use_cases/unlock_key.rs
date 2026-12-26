use std::path::{Path, PathBuf};
use std::sync::Mutex;

use zeroize::Zeroizing;

use super::super::{Outcome, UnlockError};
use crate::domains::keys::probe::{self, Locked, unlock};

/// Passphrases the user typed since sshoji opened. They stay in Rust memory and are wiped when
/// dropped.
#[derive(Default)]
pub struct Passphrases(Mutex<Vec<Entry>>);

/// A key that a connection needed. The passphrase is missing until the user types the right one.
struct Entry {
    path: PathBuf,
    /// The path as the user sees it.
    name: String,
    passphrase: Option<Zeroizing<String>>,
}

impl Passphrases {
    /// Opens a protected key for one attempt, or notes that its passphrase is needed.
    pub(in crate::domains::connections) fn open(
        &self,
        home: &Path,
        path: &Path,
        text: &str,
    ) -> Result<Zeroizing<String>, Outcome> {
        let mut entries = self.0.lock().map_err(|_| Outcome::Unsupported)?;
        let known = entries.iter().position(|entry| entry.path == path);
        if let Some(passphrase) = known.and_then(|index| entries[index].passphrase.as_ref()) {
            match unlock(text, passphrase) {
                Ok(key) => return Ok(key),
                Err(Locked::Unsupported) => return Err(Outcome::IdentityUnsupported),
                // The file has a new passphrase since then.
                Err(Locked::WrongPassphrase) => {}
            }
        }
        let name = path.strip_prefix(home).map_or_else(
            |_| path.display().to_string(),
            |path| format!("~/{}", path.display()),
        );
        if let Some(index) = known {
            entries.remove(index);
        }
        entries.push(Entry {
            path: path.into(),
            name: name.clone(),
            passphrase: None,
        });
        Err(Outcome::LockedIdentity(name))
    }

    pub fn clear(&self) {
        if let Ok(mut entries) = self.0.lock() {
            entries.clear();
        }
    }
}

/// Keeps a passphrase that opens a key a connection asked for. It connects to nothing.
pub fn execute(
    passphrases: &Passphrases,
    name: &str,
    passphrase: Zeroizing<String>,
) -> Result<(), UnlockError> {
    let mut entries = passphrases.0.lock().map_err(|_| UnlockError::Failed)?;
    let entry = entries
        .iter_mut()
        .find(|entry| entry.name == name)
        .ok_or(UnlockError::Expired)?;
    let (_, bytes) = probe::load(&entry.path).map_err(|_| UnlockError::Failed)?;
    let text = std::str::from_utf8(&bytes).map_err(|_| UnlockError::Failed)?;
    unlock(text.trim(), &passphrase).map_err(|error| match error {
        Locked::WrongPassphrase => UnlockError::Wrong,
        Locked::Unsupported => UnlockError::Unsupported,
    })?;
    entry.passphrase = Some(passphrase);
    Ok(())
}
