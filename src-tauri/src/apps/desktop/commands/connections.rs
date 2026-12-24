use crate::domains::connections::{self, Outcome};
use crate::domains::hosts::types::BlockSession;

#[tauri::command]
pub async fn test_host_draft(session: BlockSession) -> Outcome {
    let Some(home) = std::env::home_dir().filter(|path| path.is_absolute()) else {
        return Outcome::Unsupported;
    };
    tauri::async_runtime::spawn_blocking(move || {
        connections::use_cases::test_connection::execute_draft(&home, &session)
    })
    .await
    .unwrap_or(Outcome::Unsupported)
}

#[tauri::command]
pub async fn test_connection(revision: String, row: usize, path: Option<String>) -> Outcome {
    let Some(home) = std::env::home_dir().filter(|path| path.is_absolute()) else {
        return Outcome::Unsupported;
    };
    tauri::async_runtime::spawn_blocking(move || {
        connections::use_cases::test_connection::execute(&home, &revision, row, path.as_deref())
    })
    .await
    .unwrap_or(Outcome::Unsupported)
}
