use std::collections::HashMap;
use std::path::Path;

use rusqlite::Transaction;
use sha2::{Digest, Sha256};

use super::super::repositories::{machine, transaction};
use super::super::types::WorkspaceError;
use super::versions;
use crate::domains::hosts::types::{HostReport, Kind, Status};

pub(super) type Aliases<'a> = HashMap<String, Option<(&'a str, &'a str)>>;

fn literal(alias: &str) -> bool {
    !alias.is_empty() && !alias.starts_with('!') && !alias.contains(['*', '?'])
}

fn aliases(report: &HostReport) -> Result<Aliases<'_>, WorkspaceError> {
    if !report.diagnostics.is_empty()
        || matches!(report.status, Status::Unreadable | Status::Malformed)
    {
        return Err(WorkspaceError::Unavailable);
    }
    let mut aliases = HashMap::new();
    for block in &report.blocks {
        if block.kind != Kind::Host {
            continue;
        }
        for alias in block.aliases.iter().filter(|alias| literal(alias)) {
            aliases
                .entry(alias.to_ascii_lowercase())
                .and_modify(|entry| *entry = None)
                .or_insert(Some((block.file.as_str(), alias.as_str())));
        }
    }
    Ok(aliases)
}

fn difference<'a>(left: &'a [String], right: &[String]) -> Option<&'a str> {
    let mut changed = left.iter().filter(|alias| {
        literal(alias) && !right.iter().any(|other| alias.eq_ignore_ascii_case(other))
    });
    let alias = changed.next()?;
    changed.next().is_none().then_some(alias)
}

/// Journal only a one-to-one substitution, using full source text for both fingerprints.
pub fn prepare(
    data: &Path,
    report: &HostReport,
    file: &str,
    old: &[String],
    new: &[String],
    before: &str,
    after: &str,
) -> Result<(), WorkspaceError> {
    let entries = aliases(report)?;
    let pair = difference(old, new).zip(difference(new, old));
    let rename = pair.filter(|(from, to)| {
        matches!(entries.get(&from.to_ascii_lowercase()), Some(Some((source, _))) if *source == file)
            && !entries.contains_key(&to.to_ascii_lowercase())
    });
    transaction(data, |tx| {
        synchronize(report, entries, tx)?;
        if let Some((from, to)) = rename {
            machine::prepare_rename(
                file,
                from,
                to,
                &Sha256::digest(before),
                &Sha256::digest(after),
                tx,
            )?;
        }
        Ok(())
    })
}

/// Finish or abandon an interrupted rename against a fresh host report.
pub fn reconcile(data: &Path, report: &HostReport) -> Result<(), WorkspaceError> {
    transaction(data, |tx| sync(report, tx))
}

pub(super) fn sync(report: &HostReport, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    synchronize(report, aliases(report)?, tx)
}

fn synchronize(
    report: &HostReport,
    mut entries: Aliases<'_>,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    versions::relink(report, &entries, tx)?;
    for binding in machine::bindings(tx)? {
        let mut expected = Some(binding.alias.as_str());
        if let Some(pending) = &binding.pending {
            machine::clear_pending(&binding.id, tx)?;
            expected = report
                .sources
                .iter()
                .find(|source| source.label() == binding.file)
                .and_then(|source| {
                    let fingerprint = Sha256::digest(&source.text);
                    if fingerprint[..] == pending.after[..] {
                        Some(pending.alias.as_str())
                    } else if fingerprint[..] == pending.before[..] {
                        Some(binding.alias.as_str())
                    } else {
                        None
                    }
                });
        }
        let key = expected.map(str::to_ascii_lowercase);
        let entry = key.as_ref().and_then(|key| entries.get_mut(key));
        if let Some(slot) = entry
            && let Some((file, alias)) = *slot
            && file == binding.file
        {
            if alias != binding.alias {
                machine::attach(file, alias, &binding.id, tx)?;
            }
            *slot = None;
        } else {
            machine::detach(&binding.id, tx)?;
        }
    }
    machine::discard_empty(tx)?;
    machine::create(entries.into_values().flatten(), tx)
}
