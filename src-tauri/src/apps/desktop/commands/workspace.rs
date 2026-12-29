use std::{path::Path, sync::Arc};

use tauri::{AppHandle, Manager};

use crate::domains::forwards::{running::Forwards, use_cases::follow};
use crate::domains::hosts::{types::HostReport, use_cases::read};
use crate::domains::workspace::types::{Action, Workspace, WorkspaceError};
use crate::domains::workspace_guard;

/// Runs `action` against the report the caller has seen, while no other edit can start.
pub(super) async fn with_report<T, E>(
    app: AppHandle,
    revision: String,
    action: impl FnOnce(&AppHandle, &Path, &HostReport) -> Result<T, E> + Send + 'static,
) -> Result<T, E>
where
    T: Send + 'static,
    E: From<WorkspaceError> + Send + 'static,
{
    let data = app
        .path()
        .app_data_dir()
        .map_err(|_| WorkspaceError::Unavailable)?;
    tauri::async_runtime::spawn_blocking(move || {
        let home = std::env::home_dir()
            .filter(|path| path.is_absolute())
            .ok_or(WorkspaceError::Unavailable)?;
        let _guard = workspace_guard(&data).map_err(|_| WorkspaceError::Unavailable)?;
        let report = read::execute(&home);
        if report.revision != revision {
            return Err(WorkspaceError::Stale.into());
        }
        action(&app, &data, &report)
    })
    .await
    .map_err(|_| WorkspaceError::Failed)?
}

pub(super) async fn run(
    app: AppHandle,
    revision: String,
    action: Action,
) -> Result<Workspace, WorkspaceError> {
    with_report(app, revision, move |app, data, report| {
        follow::execute(data, report, &app.state::<Arc<Forwards>>(), action)
    })
    .await
}

#[tauri::command]
pub async fn read_workspace(app: AppHandle, revision: String) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::Read).await
}

#[tauri::command]
pub async fn update_machine(
    app: AppHandle,
    revision: String,
    id: String,
    description: String,
    icon: String,
    color: Option<String>,
    groups: Vec<String>,
) -> Result<Workspace, WorkspaceError> {
    run(
        app,
        revision,
        Action::UpdateMachine {
            id,
            description,
            icon,
            color,
            groups,
        },
    )
    .await
}

#[tauri::command]
pub async fn set_favorite(
    app: AppHandle,
    revision: String,
    ids: Vec<String>,
    favorite: bool,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::SetFavorite { ids, favorite }).await
}

#[tauri::command]
pub async fn set_icon(
    app: AppHandle,
    revision: String,
    kind: String,
    ids: Vec<String>,
    icon: String,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::SetIcon { kind, ids, icon }).await
}

#[tauri::command]
pub async fn save_annotation(
    app: AppHandle,
    revision: String,
    id: String,
    number: Option<i64>,
    text: String,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::SaveAnnotation { id, number, text }).await
}

#[tauri::command]
pub async fn delete_annotation(
    app: AppHandle,
    revision: String,
    id: String,
    number: i64,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::DeleteAnnotation { id, number }).await
}

#[tauri::command]
pub async fn save_group(
    app: AppHandle,
    revision: String,
    id: Option<String>,
    name: String,
    color: Option<String>,
    icon: Option<String>,
    hosts: Option<bool>,
    keys: Option<bool>,
) -> Result<Workspace, WorkspaceError> {
    run(
        app,
        revision,
        Action::SaveGroup {
            id,
            name,
            color,
            icon,
            hosts,
            keys,
        },
    )
    .await
}

#[tauri::command]
pub async fn update_key(
    app: AppHandle,
    revision: String,
    path: String,
    icon: String,
    color: Option<String>,
    groups: Vec<String>,
) -> Result<Workspace, WorkspaceError> {
    run(
        app,
        revision,
        Action::UpdateKey {
            path,
            icon,
            color,
            groups,
        },
    )
    .await
}

#[tauri::command]
pub async fn add_group_items(
    app: AppHandle,
    revision: String,
    group: String,
    kind: String,
    ids: Vec<String>,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::AddGroupItems { group, kind, ids }).await
}

#[tauri::command]
pub async fn remove_group_items(
    app: AppHandle,
    revision: String,
    group: String,
    kind: String,
    ids: Vec<String>,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::RemoveGroupItems { group, kind, ids }).await
}

#[tauri::command]
pub async fn delete_group(
    app: AppHandle,
    revision: String,
    id: String,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::DeleteGroup { id }).await
}

#[tauri::command]
pub async fn reassign_machine(
    app: AppHandle,
    revision: String,
    id: String,
    target: String,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::ReassignMachine { id, target }).await
}

#[tauri::command]
pub async fn delete_machine(
    app: AppHandle,
    revision: String,
    id: String,
) -> Result<Workspace, WorkspaceError> {
    run(app, revision, Action::DeleteMachine { id }).await
}
