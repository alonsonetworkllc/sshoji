use std::path::Path;

use super::super::repositories::{machine, transaction};
use super::super::types::{Action, Forward, Workspace, WorkspaceError};
use super::rename;
use crate::domains::hosts::types::HostReport;

fn field(value: &str, max: usize, required: bool) -> Result<&str, WorkspaceError> {
    let value = value.trim();
    if (required && value.is_empty()) || value.contains('\0') || value.chars().count() > max {
        return Err(WorkspaceError::Invalid);
    }
    Ok(value)
}

fn port(value: i64, lowest: u16) -> Result<u16, WorkspaceError> {
    u16::try_from(value)
        .ok()
        .filter(|port| *port >= lowest)
        .ok_or(WorkspaceError::Invalid)
}

fn target_host(value: &str) -> Result<&str, WorkspaceError> {
    let host = field(value, 253, true)?;
    if host.starts_with('-')
        || !host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ':'))
    {
        return Err(WorkspaceError::Invalid);
    }
    Ok(host)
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
            Action::SetFavorite { ids, favorite } => machine::set_favorite(&ids, favorite, tx)?,
            Action::SetIcon { kind, ids, icon } => {
                machine::set_icon(&kind, &ids, field(&icon, 64, false)?, tx)?;
            }
            Action::RecordConnection { id, at } => machine::record_connection(&id, at, tx)?,
            Action::SaveForward {
                id,
                previous,
                listen_port,
                target_host: host,
                target_port,
                label,
                open_to_network,
            } => machine::save_forward(
                &id,
                previous,
                &Forward {
                    listen_port: port(listen_port, 1024)?,
                    target_host: target_host(&host)?.into(),
                    target_port: port(target_port, 1)?,
                    label: field(&label, 80, false)?.into(),
                    open_to_network,
                    favorite: false,
                },
                tx,
            )?,
            Action::DeleteForward { id, listen_port } => {
                machine::delete_forward(&id, listen_port, tx)?;
                machine::discard_empty(tx)?;
            }
            Action::SetForwardFavorite {
                listen_port,
                favorite,
            } => machine::set_forward_favorite(listen_port, favorite, tx)?,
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
                machine::check_key(&path)?;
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
            Action::RemoveGroupItems { group, kind, ids } => {
                machine::remove_group_items(&group, &kind, &ids, tx)?;
            }
            Action::DeleteGroup { id } => {
                machine::delete_group(&id, tx)?;
                machine::discard_empty(tx)?;
            }
            Action::ReassignMachine { id, target } => machine::reassign(&id, &target, tx)?,
            Action::DeleteMachine { id } => machine::delete_detached(&id, tx)?,
        }
        machine::snapshot(tx)
    })
}
