use std::path::PathBuf;

use tauri::{AppHandle, Manager};

use crate::domains::hosts::types::{
    BlockSession, BlockView, EditError, HostPreview, HostReport, SaveResult,
};
use crate::domains::hosts::use_cases::{preview, read, save};

fn home() -> Option<PathBuf> {
    std::env::home_dir().filter(|path| path.is_absolute())
}

#[tauri::command]
pub async fn read_hosts() -> Result<HostReport, &'static str> {
    let home = home().ok_or("homeUnavailable")?;
    tauri::async_runtime::spawn_blocking(move || read::execute(&home))
        .await
        .map_err(|_| "readFailed")
}

#[tauri::command]
pub async fn read_host_block(session: BlockSession) -> Result<BlockView, EditError> {
    let home = home().ok_or(EditError::Unsafe)?;
    tauri::async_runtime::spawn_blocking(move || preview::read_block(&home, &session))
        .await
        .map_err(|_| EditError::Unsafe)?
}

#[tauri::command]
pub async fn preview_host_block(
    app: AppHandle,
    session: BlockSession,
) -> Result<HostPreview, EditError> {
    let home = home().ok_or(EditError::Unsafe)?;
    tauri::async_runtime::spawn_blocking(move || {
        preview::execute(&home, &app.state::<preview::Reviews>(), session)
    })
    .await
    .map_err(|_| EditError::Unsafe)?
}

#[tauri::command]
pub async fn preview_delete_host(
    app: AppHandle,
    session: BlockSession,
) -> Result<HostPreview, EditError> {
    let home = home().ok_or(EditError::Unsafe)?;
    tauri::async_runtime::spawn_blocking(move || {
        preview::delete(&home, &app.state::<preview::Reviews>(), session)
    })
    .await
    .map_err(|_| EditError::Unsafe)?
}

#[tauri::command]
pub async fn save_host(app: AppHandle, id: String) -> Result<SaveResult, EditError> {
    let home = home().ok_or(EditError::Unsafe)?;
    tauri::async_runtime::spawn_blocking(move || {
        let data = app.path().app_data_dir().ok();
        save::execute(
            &home,
            data.as_deref(),
            &app.state::<preview::Reviews>(),
            &id,
        )
    })
    .await
    .map_err(|_| EditError::WriteFailed)?
}
