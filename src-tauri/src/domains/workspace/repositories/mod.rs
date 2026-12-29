use std::path::Path;

use rusqlite::{Error, ErrorCode, Transaction, TransactionBehavior};

use super::types::WorkspaceError;
use crate::clients::sqlite;

pub mod key_folder;
pub mod machine;
pub mod settings;
pub mod version;

impl From<Error> for WorkspaceError {
    fn from(error: Error) -> Self {
        match error.sqlite_error_code() {
            Some(ErrorCode::ConstraintViolation) => Self::Conflict,
            _ => Self::Failed,
        }
    }
}

const SCHEMA: &str = include_str!("schema.sql");

pub fn transaction<T>(
    data: &Path,
    action: impl FnOnce(&Transaction<'_>) -> Result<T, WorkspaceError>,
) -> Result<T, WorkspaceError> {
    let mut db = sqlite::open(data).map_err(|_| WorkspaceError::Unavailable)?;
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|_| WorkspaceError::Unavailable)?;
    tx.execute_batch(SCHEMA)
        .map_err(|_| WorkspaceError::Unavailable)?;
    for (table, name, definition) in [
        ("machine", "color", "TEXT NOT NULL DEFAULT ''"),
        (
            "machine",
            "favorite",
            "INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1))",
        ),
        ("machine", "last_connected", "INTEGER"),
        ("key_metadata", "color", "TEXT NOT NULL DEFAULT ''"),
        (
            "port_forward",
            "open_to_network",
            "INTEGER NOT NULL DEFAULT 0 CHECK (open_to_network IN (0, 1))",
        ),
        (
            "port_forward",
            "favorite",
            "INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1))",
        ),
        ("group_name", "color", "TEXT NOT NULL DEFAULT ''"),
        ("group_name", "icon", "TEXT NOT NULL DEFAULT ''"),
        (
            "group_name",
            "hosts",
            "INTEGER NOT NULL DEFAULT 1 CHECK (hosts IN (0, 1))",
        ),
        (
            "group_name",
            "keys",
            "INTEGER NOT NULL DEFAULT 1 CHECK (keys IN (0, 1))",
        ),
        (
            "settings",
            "theme",
            "TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark'))",
        ),
        (
            "settings",
            "language",
            "TEXT CHECK (language GLOB '[a-z][a-z]')",
        ),
    ] {
        let exists: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info(?) WHERE name = ?)",
            [table, name],
            |row| row.get(0),
        )?;
        if !exists {
            tx.execute_batch(&format!(
                "ALTER TABLE {table} ADD COLUMN {name} {definition}"
            ))?;
        }
    }
    // SQLite cannot change a CHECK, so a table from before the newest terminal is made again.
    let outdated: bool = tx.query_row(
        "SELECT sql NOT LIKE '%ptyxis%' FROM sqlite_schema WHERE type = 'table' AND name = 'settings'",
        [],
        |row| row.get(0),
    )?;
    if outdated {
        let saved = settings::saved(&tx)?;
        let preferences = settings::read(&tx)?;
        tx.execute_batch("DROP TABLE settings")?;
        tx.execute_batch(SCHEMA)?;
        if saved {
            settings::save(&preferences, &tx)?;
        }
    }
    let result = action(&tx)?;
    tx.commit()?;
    Ok(result)
}
