use rusqlite::Transaction;

use super::super::types::WorkspaceError;

pub fn list(tx: &Transaction<'_>) -> Result<Vec<String>, WorkspaceError> {
    let mut query = tx.prepare("SELECT path FROM key_folder ORDER BY path")?;
    let paths = query.query_map([], |row| row.get(0))?;
    Ok(paths.collect::<Result<_, _>>()?)
}

pub fn remember(path: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute("INSERT OR IGNORE INTO key_folder(path) VALUES (?)", [path])?;
    Ok(())
}

pub fn forget(path: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute("DELETE FROM key_folder WHERE path = ?", [path])?;
    Ok(())
}
