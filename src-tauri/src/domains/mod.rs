pub mod connections;
pub mod files;
pub mod forwards;
pub mod hosts;
pub mod keys;
pub mod terminals;
pub mod workspace;

use std::{
    fs::{self, File, TryLockError},
    ops::Deref,
    path::Path,
};

/// A file this process holds an exclusive lock on until dropped.
pub(crate) struct Locked(File);

impl Locked {
    pub(crate) fn new(file: File) -> Result<Self, TryLockError> {
        file.try_lock()?;
        Ok(Self(file))
    }
}

impl Deref for Locked {
    type Target = File;

    fn deref(&self) -> &File {
        &self.0
    }
}

impl Drop for Locked {
    fn drop(&mut self) {
        // A concurrent fork can retain a copy of the descriptor until exec.
        let _ = self.0.unlock();
    }
}

// SQLite transactions alone cannot protect the file replacement between two commits.
pub(crate) fn workspace_guard(data: &Path) -> Result<Locked, ()> {
    fs::create_dir_all(data).map_err(|_| ())?;
    let file = File::options()
        .create(true)
        .truncate(false)
        .write(true)
        .open(data.join("workspace.lock"))
        .map_err(|_| ())?;
    Locked::new(file).map_err(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_dropped_lock_is_free_while_a_new_process_still_shares_the_file() {
        let home = tempfile::tempdir().unwrap();
        let path = home.path().join("config");
        let file = File::create(&path).unwrap();
        // A clone shares the lock just as a process does while it starts.
        let _shared = file.try_clone().unwrap();
        let held = Locked::new(file).unwrap();
        let again = || Locked::new(File::open(&path).unwrap());
        assert!(matches!(again(), Err(TryLockError::WouldBlock)));
        drop(held);
        assert!(again().is_ok());
    }
}
