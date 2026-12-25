use tauri::{AppHandle, Manager, async_runtime::spawn_blocking};

use super::workspace::with_report;
use crate::domains::{
    terminals::{launcher, types::ConnectError, use_cases::connect},
    workspace::{
        types::{Preferences, Settings, Workspace, WorkspaceError},
        use_cases::settings,
    },
};

#[tauri::command]
pub async fn connect_host(
    app: AppHandle,
    revision: String,
    id: String,
) -> Result<Workspace, ConnectError> {
    with_report(app, revision, move |_, data, report| {
        connect::execute(data, report, id, launcher::open)
    })
    .await
}

async fn settings(app: AppHandle, save: Option<Preferences>) -> Result<Settings, WorkspaceError> {
    let data = app
        .path()
        .app_data_dir()
        .map_err(|_| WorkspaceError::Unavailable)?;
    spawn_blocking(move || {
        let preferences = match save {
            Some(preferences) => {
                settings::save(&data, &preferences)?;
                preferences
            }
            None => settings::read(&data)?,
        };
        Ok(Settings {
            preferences,
            terminals: launcher::installed(),
        })
    })
    .await
    .map_err(|_| WorkspaceError::Failed)?
}

#[tauri::command]
pub async fn read_settings(app: AppHandle) -> Result<Settings, WorkspaceError> {
    settings(app, None).await
}

#[tauri::command]
pub async fn save_settings(
    app: AppHandle,
    settings: Preferences,
) -> Result<Settings, WorkspaceError> {
    self::settings(app, Some(settings)).await
}
