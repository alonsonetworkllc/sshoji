use tauri::{AppHandle, Manager};

use crate::domains::hosts::use_cases::read;
use crate::domains::workspace::types::{Action, Workspace, WorkspaceError};
use crate::domains::workspace::use_cases::organize;
use crate::domains::workspace_guard;

async fn run(
    app: AppHandle,
    revision: String,
    action: Action,
) -> Result<Workspace, WorkspaceError> {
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
            return Err(WorkspaceError::Stale);
        }
        organize::execute(&data, &report, action)
    })
    .await
    .map_err(|_| WorkspaceError::Failed)?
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
