use std::path::Path;
use std::sync::Mutex;

use uuid::Uuid;

use super::super::types::{
    BlockSession, BlockView, EditError, HostBlock, HostPreview, HostReport, Kind, Source,
};
use super::{block, patch, read};

// Only a single-use ID can authorize the exact replacement held here.
#[derive(Default)]
pub struct Reviews(pub(super) Mutex<Option<Pending>>);

pub(super) struct Pending {
    pub id: String,
    pub revision: String,
    pub source: Source,
    pub rename: Option<(usize, Vec<String>)>,
    pub text: String,
}

fn select<'a>(
    report: &'a HostReport,
    session: &BlockSession,
) -> Result<(Option<&'a HostBlock>, usize), EditError> {
    if report.revision != session.revision {
        return Err(EditError::Stale);
    }
    let target = session
        .row
        .map(|row| report.blocks.get(row).ok_or(EditError::Stale))
        .transpose()?;
    if target
        .map_or(report.create_reason, |block| block.read_only)
        .is_some()
    {
        return Err(EditError::ReadOnly);
    }
    let file = target.map_or(read::MAIN, |block| block.file.as_str());
    let index = report
        .sources
        .iter()
        .position(|source| source.label() == file)
        .ok_or(EditError::Stale)?;
    Ok((target, index))
}

/// Expose only the selected declaration, and only when the full editor requests it.
pub fn read_block(home: &Path, session: &BlockSession) -> Result<BlockView, EditError> {
    let report = read::execute(home);
    let (target, index) = select(&report, session)?;
    block::view(&report, &report.sources[index], target, session)
}

/// Preview removal only for a single literal Host declaration.
pub fn delete(
    home: &Path,
    reviews: &Reviews,
    session: BlockSession,
) -> Result<HostPreview, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    *pending = None;
    let mut report = read::execute(home);
    let (target, index) = select(&report, &session)?;
    let target = target.ok_or(EditError::ReadOnly)?;
    if target.kind != Kind::Host
        || target.aliases.len() != 1
        || target.aliases[0].contains(['*', '?', '!'])
    {
        return Err(EditError::ReadOnly);
    }
    let change = block::remove(&report.sources[index], target)?;
    let preview = HostPreview {
        id: Uuid::new_v4().to_string(),
        file: target.file.clone(),
        line: change.line,
        diff: change.diff,
        earlier: Vec::new(),
    };
    *pending = Some(Pending {
        id: preview.id.clone(),
        revision: report.revision,
        source: report.sources.swap_remove(index),
        rename: None,
        text: change.text,
    });
    Ok(preview)
}

/// Build a preview against the same declarations the user opened.
pub fn execute(
    home: &Path,
    reviews: &Reviews,
    session: BlockSession,
) -> Result<HostPreview, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    *pending = None;
    let mut report = read::execute(home);
    let (target, index) = select(&report, &session)?;
    let earlier = &report.blocks[..session.row.unwrap_or(report.blocks.len())];
    let source = &report.sources[index];
    let file = target.map_or(read::MAIN, |block| block.file.as_str());
    let change = match (&session.text, &session.draft) {
        (None, Some(draft)) => patch::apply(&report, source, target, draft)?,
        (None, None) => return Err(EditError::NoChanges),
        (Some(_), _) => block::apply(&report, source, target, &session)?,
    };
    if !read::fits(&report, file, &source.text, &change.text) {
        return Err(EditError::Limit);
    }
    let aliases = block::header(&change)?;
    let broad = aliases.iter().any(|name| name.contains(['*', '?']));
    let preview = HostPreview {
        id: Uuid::new_v4().to_string(),
        file: file.to_owned(),
        line: change.line,
        diff: change.diff,
        earlier: earlier
            .iter()
            .filter(|block| {
                broad
                    || block.kind != Kind::Host
                    || block.aliases.iter().any(|alias| {
                        alias.contains(['*', '?'])
                            || aliases.iter().any(|name| name.eq_ignore_ascii_case(alias))
                    })
            })
            .map(|block| format!("{}:{}", block.file, block.line))
            .collect(),
    };
    *pending = Some(Pending {
        id: preview.id.clone(),
        revision: report.revision,
        rename: session
            .row
            .filter(|&row| report.blocks[row].aliases != aliases)
            .map(|row| (row, aliases)),
        source: report.sources.swap_remove(index),
        text: change.text,
    });
    Ok(preview)
}
