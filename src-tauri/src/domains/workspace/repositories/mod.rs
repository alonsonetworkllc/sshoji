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
    let result = action(&tx)?;
    tx.commit()?;
    Ok(result)
}
