use crate::domains::{workspace::use_cases::rename, workspace_guard};
use std::path::Path;

use super::super::repositories::config::write;
use super::super::types::{EditError, SaveResult};
use super::{preview::Reviews, read};

/// Commit exactly the previewed bytes, rejecting changes to any input file.
pub fn execute(
    home: &Path,
    data: Option<&Path>,
    reviews: &Reviews,
    id: &str,
) -> Result<SaveResult, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    if pending.as_ref().is_none_or(|review| review.id != id) {
        return Err(EditError::Stale);
    }
    let data = data.ok_or(EditError::WorkspaceUnavailable)?;
    let _workspace = workspace_guard(data).map_err(|_| EditError::WorkspaceUnavailable)?;
    let review = pending.take().ok_or(EditError::Stale)?;
    let current = read::execute(home);
    if current.revision != review.revision || !current.diagnostics.is_empty() {
        return Err(EditError::Stale);
    }
    let renamed = review.rename.is_some();
    if let Some((row, aliases)) = review.rename {
        let block = &current.blocks[row];
        rename::prepare(
            data,
            &current,
            &block.file,
            &block.aliases,
            &aliases,
            &review.source.text,
            &review.text,
        )
        .map_err(|_| EditError::WorkspaceUnavailable)?;
    } else {
        // A second replacement would erase the fingerprint needed to recover an interrupted rename.
        rename::reconcile(data, &current).map_err(|_| EditError::WorkspaceUnavailable)?;
    }
    let replacement = write::replace(home, &review.source, &review.alias, &review.text);
    let report = read::execute(home);
    let workspace_pending = renamed && rename::reconcile(data, &report).is_err();
    Ok(SaveResult {
        backup: replacement?,
        report,
        workspace_pending,
    })
}
