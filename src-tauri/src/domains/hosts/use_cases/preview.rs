use std::path::Path;
use std::sync::Mutex;

use sha2::{Digest, Sha256};
use uuid::Uuid;

use super::super::types::{
    BlockSession, BlockView, EditError, HostBlock, HostPreview, HostReport, Kind, Source,
};
use super::{block, patch, read};
use crate::domains::hosts::repositories::config::write;
use crate::domains::workspace::types::{Change, WorkspaceError};
use crate::domains::workspace::use_cases::versions;

// Only a single-use ID can authorize the exact replacement held here.
#[derive(Default)]
pub struct Reviews(pub(super) Mutex<Option<Pending>>);

pub(super) struct Pending {
    pub id: String,
    pub revision: String,
    pub source: Source,
    pub rename: Option<(usize, Vec<String>)>,
    pub alias: String,
    pub change: Change,
    pub restores: Option<i64>,
    /// None removes the file.
    pub text: Option<String>,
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

/// Name the deleted hosts in the list of earlier versions, without listing dozens of them.
fn summary(targets: &[&HostBlock]) -> String {
    const NAMED: usize = 3;
    let names: Vec<_> = targets
        .iter()
        .take(NAMED)
        .map(|block| block.aliases[0].as_str())
        .collect();
    let names = names.join(", ");
    match targets.len().saturating_sub(NAMED) {
        0 => names,
        more => format!("{names} +{more}"),
    }
}

/// Preview removal of literal Host declarations that share one file.
pub fn delete(
    home: &Path,
    reviews: &Reviews,
    revision: &str,
    rows: &[usize],
) -> Result<HostPreview, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    *pending = None;
    let mut report = read::execute(home);
    if report.revision != revision {
        return Err(EditError::Stale);
    }
    let mut targets = rows
        .iter()
        .map(|&row| report.blocks.get(row).ok_or(EditError::Stale))
        .collect::<Result<Vec<_>, _>>()?;
    let file = targets.first().ok_or(EditError::Stale)?.file.clone();
    if targets.iter().any(|target| {
        target.file != file
            || target.read_only.is_some()
            || target.kind != Kind::Host
            || target.aliases.len() != 1
            || target.aliases[0].contains(['*', '?', '!'])
    }) {
        return Err(EditError::ReadOnly);
    }
    targets.sort_by_key(|target| target.line);
    targets.dedup_by_key(|target| target.line);
    let index = report
        .sources
        .iter()
        .position(|source| source.label() == file)
        .ok_or(EditError::Stale)?;
    let change = block::remove(&report.sources[index], &targets)?;
    let alias = summary(&targets);
    let preview = HostPreview {
        id: Uuid::new_v4().to_string(),
        file,
        line: change.line,
        diff: change.diff,
        ..HostPreview::default()
    };
    *pending = Some(Pending {
        id: preview.id.clone(),
        alias,
        revision: report.revision,
        source: report.sources.swap_remove(index),
        rename: None,
        change: Change::Delete,
        restores: None,
        text: Some(change.text),
    });
    Ok(preview)
}

/// Preview the whole file as it was before one recorded save, against what it holds now.
pub fn restore(
    home: &Path,
    data: Option<&Path>,
    reviews: &Reviews,
    id: i64,
) -> Result<HostPreview, EditError> {
    let mut pending = reviews.0.lock().map_err(|_| EditError::Unsafe)?;
    *pending = None;
    let data = data.ok_or(EditError::WorkspaceUnavailable)?;
    let version = versions::find(data, id).map_err(|error| match error {
        WorkspaceError::Stale => EditError::BackupUnavailable,
        _ => EditError::WorkspaceUnavailable,
    })?;
    let mut report = read::execute(home);
    if !report.diagnostics.is_empty() {
        return Err(EditError::ReadOnly);
    }
    let index = report
        .sources
        .iter()
        .position(|source| source.label() == version.file)
        .ok_or(EditError::ReadOnly)?;
    let source = &report.sources[index];
    write::check(home, source)?;
    let text = version
        .backup
        .map(|label| write::read_copy(home, &label))
        .transpose()?;
    let after = text.as_deref().unwrap_or_default();
    let diff = block::compare(&source.text, after)?;
    // Saves need a complete read, so an incomplete result could not be undone.
    if !read::complete(home, source, after) {
        return Err(EditError::Incomplete);
    }
    let preview = HostPreview {
        id: Uuid::new_v4().to_string(),
        file: version.file,
        line: diff.first().map_or(1, |line| line.line),
        diff,
        earlier: Vec::new(),
        changed: Sha256::digest(&source.text)[..] != version.after[..],
        removes_file: text.is_none(),
    };
    *pending = Some(Pending {
        id: preview.id.clone(),
        alias: version.alias,
        revision: report.revision,
        source: report.sources.swap_remove(index),
        rename: None,
        change: Change::Restore,
        restores: Some(id),
        text,
    });
    Ok(preview)
}

fn change(
    report: &HostReport,
    target: Option<&HostBlock>,
    source: &Source,
    session: &BlockSession,
) -> Result<patch::Change, EditError> {
    let change = match (&session.text, &session.draft) {
        (None, Some(draft)) => patch::apply(report, source, target, draft)?,
        (None, None) => return Err(EditError::NoChanges),
        (Some(_), _) => block::apply(report, source, target, session)?,
    };
    let file = target.map_or(read::MAIN, |block| block.file.as_str());
    if !read::fits(report, file, &source.text, &change.text) {
        return Err(EditError::Limit);
    }
    Ok(change)
}

/// Report the configuration a save would produce, and the row of the edited host.
pub fn draft(home: &Path, session: &BlockSession) -> Result<(HostReport, usize), EditError> {
    let report = read::execute(home);
    let (target, index) = select(&report, session)?;
    let text = match change(&report, target, &report.sources[index], session) {
        Ok(change) => change.text,
        Err(EditError::NoChanges) if session.row.is_some() => report.sources[index].text.clone(),
        Err(error) => return Err(error),
    };
    let drafted = read::with_replacement(home, report, index, text)?;
    // A new host is appended to the main file, so it is always the last block.
    let row = match session.row {
        Some(row) => row,
        None => drafted
            .blocks
            .len()
            .checked_sub(1)
            .ok_or(EditError::Stale)?,
    };
    Ok((drafted, row))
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
    let change = change(&report, target, source, &session)?;
    let aliases = block::header(&change)?;
    let alias = target
        .and_then(|block| block.aliases.first())
        .or(aliases.first())
        .map_or_else(|| "config".to_owned(), Clone::clone);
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
        ..HostPreview::default()
    };
    let rename = session
        .row
        .filter(|&row| report.blocks[row].aliases != aliases)
        .map(|row| (row, aliases));
    *pending = Some(Pending {
        id: preview.id.clone(),
        revision: report.revision,
        alias,
        change: match (session.row, &rename) {
            (None, _) => Change::Add,
            (_, Some(_)) => Change::Rename,
            _ => Change::Edit,
        },
        rename,
        restores: None,
        source: report.sources.swap_remove(index),
        text: Some(change.text),
    });
    Ok(preview)
}
