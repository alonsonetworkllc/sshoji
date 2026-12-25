pub mod connections;
pub mod files;
pub mod forwards;
pub mod hosts;
pub mod keys;
pub mod terminals;
pub mod workspace;

use std::{
    fs::{self, File},
    path::Path,
};

pub(crate) struct WorkspaceGuard(File);

impl Drop for WorkspaceGuard {
    fn drop(&mut self) {
        // A concurrent fork can retain a copy of the descriptor until exec.
        let _ = self.0.unlock();
    }
}

// SQLite transactions alone cannot protect the file replacement between two commits.
pub(crate) fn workspace_guard(data: &Path) -> Result<WorkspaceGuard, ()> {
    fs::create_dir_all(data).map_err(|_| ())?;
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(data.join("workspace.lock"))
        .map_err(|_| ())?;
    file.try_lock().map_err(|_| ())?;
    Ok(WorkspaceGuard(file))
}
