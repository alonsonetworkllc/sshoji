use std::path::Path;

use rusqlite::Connection;

/// Open the app-local store with referential integrity enabled on every connection.
pub fn open(data: &Path) -> Result<Connection, ()> {
    std::fs::create_dir_all(data).map_err(|_| ())?;
    let db = Connection::open(data.join("workspace.sqlite3")).map_err(|_| ())?;
    db.execute_batch("PRAGMA foreign_keys = ON;")
        .map_err(|_| ())?;
    Ok(db)
}
