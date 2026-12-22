use std::path::Path;

use rusqlite::{Error, ErrorCode, Transaction, TransactionBehavior};

use super::types::WorkspaceError;
use crate::clients::sqlite;

pub mod machine;

impl From<Error> for WorkspaceError {
    fn from(error: Error) -> Self {
        match error.sqlite_error_code() {
            Some(ErrorCode::ConstraintViolation) => Self::Conflict,
            _ => Self::Failed,
        }
    }
}

pub fn transaction<T>(
    data: &Path,
    action: impl FnOnce(&Transaction<'_>) -> Result<T, WorkspaceError>,
) -> Result<T, WorkspaceError> {
    let mut db = sqlite::open(data).map_err(|_| WorkspaceError::Unavailable)?;
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(|_| WorkspaceError::Unavailable)?;
    tx.execute_batch(include_str!("schema.sql"))
        .map_err(|_| WorkspaceError::Unavailable)?;
    let has_machine_color: bool = tx.query_row(
        "SELECT EXISTS(SELECT 1 FROM pragma_table_info('machine') WHERE name = 'color')",
        [],
        |row| row.get(0),
    )?;
    if !has_machine_color {
        tx.execute_batch("ALTER TABLE machine ADD COLUMN color TEXT NOT NULL DEFAULT ''")?;
    }
    for (name, definition) in [
        ("color", "TEXT NOT NULL DEFAULT ''"),
        ("icon", "TEXT NOT NULL DEFAULT ''"),
        (
            "hosts",
            "INTEGER NOT NULL DEFAULT 1 CHECK (hosts IN (0, 1))",
        ),
        ("keys", "INTEGER NOT NULL DEFAULT 1 CHECK (keys IN (0, 1))"),
    ] {
        let exists: bool = tx.query_row(
            "SELECT EXISTS(SELECT 1 FROM pragma_table_info('group_name') WHERE name = ?)",
            [name],
            |row| row.get(0),
        )?;
        if !exists {
            tx.execute_batch(&format!(
                "ALTER TABLE group_name ADD COLUMN {name} {definition}"
            ))?;
        }
    }
    let result = action(&tx)?;
    tx.commit()?;
    Ok(result)
}
