use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::Transaction;
use sha2::{Digest, Sha256};

use super::super::repositories::{machine, transaction, version};
use super::super::types::{Change, SavedVersion, WorkspaceError};
use super::rename::Aliases;
use crate::domains::hosts::types::HostReport;

/// One save about to replace a configuration file.
pub struct NewVersion<'a> {
    pub file: &'a str,
    pub alias: &'a str,
    pub change: Change,
    /// The text the save writes.
    pub after: &'a str,
    /// The version this save puts back.
    pub restores: Option<i64>,
}

/// Earlier versions of the configuration files, newest first.
pub fn list(data: &Path) -> Result<Vec<SavedVersion>, WorkspaceError> {
    transaction(data, version::list)
}

pub fn find(data: &Path, id: i64) -> Result<SavedVersion, WorkspaceError> {
    transaction(data, |tx| version::find(id, tx))
}

/// Journal a save before it reaches the disk, so an interruption cannot lose its undo or its links.
pub fn record(
    data: &Path,
    new: &NewVersion<'_>,
    backup: Option<&str>,
) -> Result<i64, WorkspaceError> {
    let at = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| WorkspaceError::Failed)?
        .as_secs() as i64;
    let after = Sha256::digest(new.after);
    transaction(data, |tx| {
        if let Some(id) = new.restores {
            version::prepare_restore(id, &after, tx)?;
        }
        version::record(new.file, new.alias, new.change, at, backup, &after, tx)
    })
}

pub fn forget(data: &Path, id: i64) -> Result<(), WorkspaceError> {
    transaction(data, |tx| version::forget(id, tx))
}

/// Give a restored file's hosts the machines they had, if the approved text reached the disk.
pub(super) fn relink(
    report: &HostReport,
    entries: &Aliases<'_>,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let Some(restore) = version::take_restore(tx)? else {
        return Ok(());
    };
    let source = report
        .sources
        .iter()
        .find(|source| source.label() == restore.file);
    if source.is_none_or(|source| Sha256::digest(&source.text)[..] != restore.after[..]) {
        return Ok(());
    }
    let mut links = version::links(restore.version, tx)?;
    links.retain(|link| {
        matches!(entries.get(&link.alias.to_ascii_lowercase()), Some(Some((file, _))) if *file == link.file)
    });
    machine::relink(&restore.file, &links, tx)
}
