use std::path::Path;

use super::super::repositories::{settings, transaction};
use super::super::types::{Preferences, WorkspaceError};

pub fn read(data: &Path) -> Result<Preferences, WorkspaceError> {
    transaction(data, settings::read)
}

pub fn save(data: &Path, preferences: &Preferences) -> Result<(), WorkspaceError> {
    transaction(data, |tx| settings::save(preferences, tx))
}
