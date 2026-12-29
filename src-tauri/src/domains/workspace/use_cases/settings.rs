use std::path::Path;

use super::super::repositories::{settings, transaction};
use super::super::types::{Preferences, WorkspaceError};

pub fn read(data: &Path) -> Result<Preferences, WorkspaceError> {
    transaction(data, settings::read)
}

/// Whether the user ever saved a setting. The first start shows Settings until then.
pub fn saved(data: &Path) -> Result<bool, WorkspaceError> {
    transaction(data, settings::saved)
}

pub fn save(data: &Path, preferences: &Preferences) -> Result<(), WorkspaceError> {
    transaction(data, |tx| settings::save(preferences, tx))
}
