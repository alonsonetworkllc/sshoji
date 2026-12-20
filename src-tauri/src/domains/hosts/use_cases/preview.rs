use std::path::Path;
use std::sync::Mutex;

use uuid::Uuid;

use super::super::types::{EditError, EditorSession, HostBlock, HostPreview, Kind, Source};
use super::{patch, read};

// The webview receives a single-use ID, never the file contents or a writable path.
#[derive(Default)]
pub struct Reviews(pub(super) Mutex<Option<Pending>>);

pub(super) struct Pending {
    pub id: String,
    pub revision: String,
    pub source: Source,
    pub text: String,
}

/// Build a preview against the same declarations the user opened.
pub fn execute(
    home: &Path,
    reviews: &Reviews,
    session: EditorSession,
) -> Result<HostPreview, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    *pending = None;
    let mut report = read::execute(home);
    if report.revision != session.revision {
        return Err(EditError::Stale);
    }
    let (target, earlier) = if let Some(alias) = &session.target {
        let index = report
            .blocks
            .iter()
            .position(|block| block.aliases.contains(alias))
            .ok_or(EditError::Stale)?;
        let block = &report.blocks[index];
        if block.read_only.is_some() {
            return Err(EditError::ReadOnly);
        }
        (Some(block), &report.blocks[..index])
    } else {
        if report.create_reason.is_some() {
            return Err(EditError::ReadOnly);
        }
        (None, report.blocks.as_slice())
    };
    let file = target.map_or(read::MAIN, |block| block.file.as_str());
    let index = report
        .sources
        .iter()
        .position(|source| source.label() == file)
        .ok_or(EditError::Stale)?;
    let source = &report.sources[index];
    let change = patch::apply(&report, source, target, &session.draft)?;
    if !read::fits(&report, file, &source.text, &change.text) {
        return Err(EditError::Limit);
    }
    let preview = HostPreview {
        id: Uuid::new_v4().to_string(),
        file: file.to_owned(),
        line: change.line,
        diff: change.diff,
        earlier: earlier.iter().filter_map(earlier_rule).collect(),
    };
    *pending = Some(Pending {
        id: preview.id.clone(),
        revision: report.revision,
        source: report.sources.swap_remove(index),
        text: change.text,
    });
    Ok(preview)
}

fn earlier_rule(block: &HostBlock) -> Option<String> {
    if block.kind == Kind::Host && !block.aliases.iter().any(|alias| alias.contains(['*', '?'])) {
        return None;
    }
    Some(format!("{}:{}", block.file, block.line))
}
