use crate::domains::hosts::{types::HostReport, use_cases::read};

#[tauri::command]
pub async fn read_hosts() -> Result<HostReport, &'static str> {
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or("homeUnavailable")?;
    tauri::async_runtime::spawn_blocking(move || read::execute(&home))
        .await
        .map_err(|_| "readFailed")
}
