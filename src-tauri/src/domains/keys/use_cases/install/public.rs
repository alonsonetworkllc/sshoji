use std::ffi::OsString;
use std::path::{Path, PathBuf};

use ssh_key::{HashAlg, PublicKey};

use crate::domains::{
    hosts::{selection::literal_path, types::HostReport},
    keys::{probe, types::Status, use_cases::inventory},
};

/// sshd refuses longer lines in older releases.
const MAX_LINE: usize = 8 * 1024;

#[derive(Debug)]
pub(super) struct PublicLine {
    pub line: String,
    pub algorithm: String,
    pub fingerprint: String,
    pub comment: String,
}

/// Reads the public half of a key the app already lists.
pub(super) fn find(
    home: &Path,
    report: &HostReport,
    files: &[PathBuf],
    folders: &[String],
    label: &str,
) -> Option<PublicLine> {
    let listed = inventory::execute(home, report, files, folders)
        .keys
        .iter()
        .any(|key| key.path == label && matches!(key.status, Status::Available | Status::Locked));
    let path = listed.then(|| literal_path(home, label))??;
    let mut key = load(&path)?;
    if key.comment().is_empty() {
        // An encrypted private key hides its comment, but its public file shows it.
        let mut public = OsString::from(&path);
        public.push(".pub");
        if let Some(pair) = load(Path::new(&public))
            && pair.key_data() == key.key_data()
        {
            key = pair;
        }
    }
    describe(&key)
}

fn load(path: &Path) -> Option<PublicKey> {
    let (_, bytes) = probe::load(path).ok()?;
    probe::public_key(std::str::from_utf8(&bytes).ok()?.trim())
}

/// Refuses a key whose comment could add another line to the server's file.
pub(super) fn describe(key: &PublicKey) -> Option<PublicLine> {
    let line = key.to_openssh().ok()?.trim_end().to_owned();
    if line.len() > MAX_LINE || line.chars().any(char::is_control) {
        return None;
    }
    Some(PublicLine {
        line,
        algorithm: key.algorithm().to_string(),
        fingerprint: key.fingerprint(HashAlg::Sha256).to_string(),
        comment: key.comment().trim().to_owned(),
    })
}
