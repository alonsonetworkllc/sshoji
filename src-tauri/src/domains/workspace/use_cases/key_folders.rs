use std::path::Path;

use super::super::repositories::{key_folder, transaction};
use super::super::types::WorkspaceError;

/// Paths of the folders whose keys are always listed. The keys stay in their folders.
pub fn list(data: &Path) -> Result<Vec<String>, WorkspaceError> {
    transaction(data, key_folder::list)
}

pub fn remember(data: &Path, path: &str) -> Result<(), WorkspaceError> {
    transaction(data, |tx| key_folder::remember(path, tx))
}

pub fn forget(data: &Path, path: &str) -> Result<(), WorkspaceError> {
    transaction(data, |tx| key_folder::forget(path, tx))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folders_survive_reopening_until_forgotten() {
        let data = tempfile::tempdir().unwrap();
        remember(data.path(), "~/b/.devops").unwrap();
        remember(data.path(), "~/a/.devops").unwrap();
        remember(data.path(), "~/b/.devops").unwrap();
        assert_eq!(list(data.path()).unwrap(), ["~/a/.devops", "~/b/.devops"]);
        forget(data.path(), "~/b/.devops").unwrap();
        assert_eq!(list(data.path()).unwrap(), ["~/a/.devops"]);
    }
}
