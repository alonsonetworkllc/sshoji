use tauri::{AppHandle, Manager, async_runtime::spawn_blocking};

use super::workspace::with_report;
use crate::domains::{
    terminals::{launcher, types::ConnectError, use_cases::connect},
    workspace::{
        types::{Preferences, Settings, Theme, Workspace, WorkspaceError},
        use_cases::settings,
    },
};

#[tauri::command]
pub async fn connect_hosts(
    app: AppHandle,
    revision: String,
    ids: Vec<String>,
) -> Result<Workspace, ConnectError> {
    with_report(app, revision, move |_, data, report| {
        connect::execute(data, report, &ids, launcher::open)
    })
    .await
}

/// Themes the whole app, so the title bar and the webview's `prefers-color-scheme` agree.
fn apply(app: &AppHandle, theme: Theme) {
    app.set_theme(match theme {
        Theme::System => None,
        Theme::Light => Some(tauri::Theme::Light),
        Theme::Dark => Some(tauri::Theme::Dark),
    });
}

/// Applies the saved theme. Unreadable settings keep the system's.
pub fn restore_theme(app: &AppHandle) {
    let data = app.path().app_data_dir().ok();
    if let Some(preferences) = data.and_then(|data| settings::read(&data).ok()) {
        apply(app, preferences.theme);
    }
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
            first_start: !settings::saved(&data)?,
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
    let saved = self::settings(app.clone(), Some(settings)).await?;
    apply(&app, saved.preferences.theme);
    Ok(saved)
}
