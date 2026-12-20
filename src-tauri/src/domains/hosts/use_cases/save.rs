use std::path::Path;

use super::super::repositories::config::write;
use super::super::types::{EditError, SaveResult};
use super::{preview::Reviews, read};

/// Commit exactly the previewed bytes, rejecting changes to any input file.
pub fn execute(home: &Path, reviews: &Reviews, id: &str) -> Result<SaveResult, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    let review = pending
        .take_if(|review| review.id == id)
        .ok_or(EditError::Stale)?;
    let current = read::execute(home);
    if current.revision != review.revision || !current.diagnostics.is_empty() {
        return Err(EditError::Stale);
    }
    let backup = write::replace(home, &review.source, &review.text)?;
    Ok(SaveResult {
        backup,
        report: read::execute(home),
    })
}
