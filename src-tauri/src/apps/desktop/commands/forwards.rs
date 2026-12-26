use std::sync::Arc;

use tauri::{AppHandle, Manager, async_runtime::spawn_blocking};

use super::workspace::{run, with_report};
use crate::domains::{
    forwards::{
        running::Forwards,
        types::{ForwardStatus, ForwardTest},
        use_cases::{edit, find, start},
    },
    workspace::types::{Action, Workspace, WorkspaceError},
};

#[tauri::command]
#[expect(clippy::too_many_arguments, reason = "the webview names each argument")]
pub async fn save_forward(
    app: AppHandle,
    revision: String,
    id: String,
    previous_port: Option<u16>,
    listen_port: i64,
    target_host: String,
    target_port: i64,
    label: String,
    open_to_network: bool,
) -> Result<Workspace, WorkspaceError> {
    let action = Action::SaveForward {
        id,
        previous: previous_port,
        listen_port,
        target_host,
        target_port,
        label,
        open_to_network,
    };
    with_report(app, revision, move |app, data, report| {
        let forwards = app.state::<Arc<Forwards>>();
        edit::execute(data, report, &forwards, previous_port, action)
    })
    .await
}

#[tauri::command]
pub async fn delete_forward(
    app: AppHandle,
    revision: String,
    id: String,
    listen_port: u16,
) -> Result<Workspace, WorkspaceError> {
    let action = Action::DeleteForward { id, listen_port };
    with_report(app, revision, move |app, data, report| {
        let forwards = app.state::<Arc<Forwards>>();
        edit::execute(data, report, &forwards, Some(listen_port), action)
    })
    .await
}

#[tauri::command]
pub async fn set_forward_favorite(
    app: AppHandle,
    revision: String,
    listen_port: u16,
    favorite: bool,
) -> Result<Workspace, WorkspaceError> {
    let action = Action::SetForwardFavorite {
        listen_port,
        favorite,
    };
    run(app, revision, action).await
}

#[tauri::command]
pub async fn start_forward(
    app: AppHandle,
    revision: String,
    listen_port: u16,
) -> Result<(), WorkspaceError> {
    with_report(app, revision, move |app, data, report| {
        start::execute(data, report, &app.state::<Arc<Forwards>>(), listen_port)
    })
    .await
}

#[tauri::command]
pub async fn test_forward(app: AppHandle, revision: String, listen_port: u16) -> ForwardTest {
    let saved = with_report(app.clone(), revision, move |_, data, report| {
        find::execute(data, report, listen_port)
    });
    let (alias, forward) = match saved.await {
        Ok(saved) => saved,
        Err(WorkspaceError::Stale) => return ForwardTest::Stale,
        Err(_) => return ForwardTest::Failed,
    };
    // Outside `with_report`, so a slow server does not hold up other changes.
    spawn_blocking(move || app.state::<Arc<Forwards>>().test(&alias, &forward))
        .await
        .unwrap_or(ForwardTest::Failed)
}

#[tauri::command]
pub async fn stop_forward(app: AppHandle, listen_port: u16) {
    let _ = spawn_blocking(move || app.state::<Arc<Forwards>>().stop(listen_port)).await;
}

#[tauri::command]
pub async fn read_forwards(app: AppHandle) -> Vec<ForwardStatus> {
    spawn_blocking(move || app.state::<Arc<Forwards>>().statuses())
        .await
        .unwrap_or_default()
}
