use std::path::Path;

use super::super::repositories::{machine, transaction};
use super::super::types::{Action, Workspace, WorkspaceError};
use super::rename;
use crate::domains::hosts::types::HostReport;

fn field(value: &str, max: usize, required: bool) -> Result<&str, WorkspaceError> {
    let value = value.trim();
    if (required && value.is_empty()) || value.contains('\0') || value.chars().count() > max {
        return Err(WorkspaceError::Invalid);
    }
    Ok(value)
}

/// Reconcile identities and return the complete post-action workspace in one transaction.
pub fn execute(
    data: &Path,
    report: &HostReport,
    action: Action,
) -> Result<Workspace, WorkspaceError> {
    transaction(data, |tx| {
        rename::sync(report, tx)?;
        match action {
            Action::Read => {}
            Action::UpdateMachine {
                id,
                description,
                icon,
                color,
                groups,
            } => {
                machine::update(
                    &id,
                    field(&description, 1000, false)?,
                    field(&icon, 64, false)?,
                    color
                        .as_deref()
                        .map(|value| field(value, 64, false))
                        .transpose()?,
                    &groups,
                    tx,
                )?;
            }
            Action::SaveAnnotation { id, number, text } => {
                machine::save_annotation(&id, number, field(&text, 4000, true)?, tx)?;
            }
            Action::DeleteAnnotation { id, number } => machine::delete_annotation(&id, number, tx)?,
            Action::SaveGroup {
                id,
                name,
                color,
                icon,
                hosts,
                keys,
            } => machine::save_group(
                id.as_deref(),
                field(&name, 80, true)?,
                color
                    .as_deref()
                    .map(|value| field(value, 64, false))
                    .transpose()?,
                icon.as_deref()
                    .map(|value| field(value, 64, false))
                    .transpose()?,
                hosts,
                keys,
                tx,
            )?,
            Action::UpdateKey {
                path,
                icon,
                color,
                groups,
            } => {
                if path.trim().is_empty() || path.contains('\0') || path.chars().count() > 4096 {
                    return Err(WorkspaceError::Invalid);
                }
                machine::update_key(
                    &path,
                    field(&icon, 64, false)?,
                    color
                        .as_deref()
                        .map(|value| field(value, 64, false))
                        .transpose()?,
                    &groups,
                    tx,
                )?;
            }
            Action::AddGroupItems { group, kind, ids } => {
                machine::add_group_items(&group, &kind, &ids, tx)?;
            }
            Action::DeleteGroup { id } => {
                machine::delete_group(&id, tx)?;
                machine::discard_empty(tx)?;
            }
            Action::ReassignMachine { id, target } => machine::reassign(&id, &target, tx)?,
        }
        machine::snapshot(tx)
    })
}
