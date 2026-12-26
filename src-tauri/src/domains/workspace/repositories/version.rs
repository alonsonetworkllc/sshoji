use rusqlite::types::{FromSql, FromSqlError, FromSqlResult, ValueRef};
use rusqlite::{OptionalExtension, Row, Transaction, params};

use super::super::types::{Change, SavedVersion, WorkspaceError};

/// Older records leave the list. Their backup files stay on disk.
const KEPT: u32 = 100;

const COLUMNS: &str = "id, file, alias, change, saved_at, backup, after_hash";

/// A machine attached to an alias when a version was recorded.
pub struct Link {
    pub machine: String,
    pub file: String,
    pub alias: String,
    pub favorite: bool,
    pub last_connected: Option<i64>,
}

pub struct Restore {
    pub version: i64,
    pub file: String,
    pub after: Vec<u8>,
}

impl Change {
    fn name(self) -> &'static str {
        match self {
            Self::Add => "add",
            Self::Edit => "edit",
            Self::Rename => "rename",
            Self::Delete => "delete",
            Self::Restore => "restore",
        }
    }
}

impl FromSql for Change {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        let name = value.as_str()?;
        [
            Self::Add,
            Self::Edit,
            Self::Rename,
            Self::Delete,
            Self::Restore,
        ]
        .into_iter()
        .find(|change| change.name() == name)
        .ok_or(FromSqlError::InvalidType)
    }
}

fn version(row: &Row<'_>) -> rusqlite::Result<SavedVersion> {
    Ok(SavedVersion {
        id: row.get(0)?,
        file: row.get(1)?,
        alias: row.get(2)?,
        change: row.get(3)?,
        saved_at: row.get(4)?,
        backup: row.get(5)?,
        after: row.get(6)?,
    })
}

/// Newest first.
pub fn list(tx: &Transaction<'_>) -> Result<Vec<SavedVersion>, WorkspaceError> {
    let mut query = tx.prepare(&format!(
        "SELECT {COLUMNS} FROM saved_version ORDER BY id DESC LIMIT ?"
    ))?;
    let versions = query.query_map([KEPT], version)?;
    Ok(versions.collect::<Result<_, _>>()?)
}

pub fn find(id: i64, tx: &Transaction<'_>) -> Result<SavedVersion, WorkspaceError> {
    tx.query_row(
        &format!("SELECT {COLUMNS} FROM saved_version WHERE id = ?"),
        [id],
        version,
    )
    .optional()?
    .ok_or(WorkspaceError::Stale)
}

/// Record a file about to change, with the machine each alias belongs to now.
pub fn record(
    file: &str,
    alias: &str,
    change: Change,
    at: i64,
    backup: Option<&str>,
    after: &[u8],
    tx: &Transaction<'_>,
) -> Result<i64, WorkspaceError> {
    // A backup name is reused only after its file was removed, so the older record is dead.
    tx.execute(
        "INSERT OR REPLACE INTO saved_version(file, alias, change, saved_at, backup, after_hash)
         VALUES (?, ?, ?, ?, ?, ?)",
        params![file, alias, change.name(), at, backup, after],
    )?;
    let id = tx.last_insert_rowid();
    tx.execute(
        "INSERT INTO version_link
         SELECT ?, id, file, alias, favorite, last_connected FROM machine WHERE attached = 1",
        [id],
    )?;
    // A restore of the oldest version still needs its links.
    tx.execute(
        "DELETE FROM saved_version WHERE id NOT IN
         (SELECT id FROM saved_version ORDER BY id DESC LIMIT ?)
         AND id NOT IN (SELECT version_id FROM pending_restore)",
        [KEPT],
    )?;
    Ok(id)
}

pub fn forget(id: i64, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute("DELETE FROM saved_version WHERE id = ?", [id])?;
    Ok(())
}

pub fn links(id: i64, tx: &Transaction<'_>) -> Result<Vec<Link>, WorkspaceError> {
    let mut query = tx.prepare(
        "SELECT machine_id, file, alias, favorite, last_connected FROM version_link
         WHERE version_id = ?",
    )?;
    let links = query.query_map([id], |row| {
        Ok(Link {
            machine: row.get(0)?,
            file: row.get(1)?,
            alias: row.get(2)?,
            favorite: row.get(3)?,
            last_connected: row.get(4)?,
        })
    })?;
    Ok(links.collect::<Result<_, _>>()?)
}

pub fn prepare_restore(
    version: i64,
    after: &[u8],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    tx.execute(
        "INSERT OR REPLACE INTO pending_restore(id, version_id, after_hash) VALUES (1, ?, ?)",
        params![version, after],
    )?;
    Ok(())
}

/// Take the restore a save left unfinished, so it is considered only once.
pub fn take_restore(tx: &Transaction<'_>) -> Result<Option<Restore>, WorkspaceError> {
    let restore = tx
        .query_row(
            "SELECT version_id, file, pending_restore.after_hash FROM pending_restore
             JOIN saved_version ON saved_version.id = version_id",
            [],
            |row| {
                Ok(Restore {
                    version: row.get(0)?,
                    file: row.get(1)?,
                    after: row.get(2)?,
                })
            },
        )
        .optional()?;
    tx.execute("DELETE FROM pending_restore", [])?;
    Ok(restore)
}
