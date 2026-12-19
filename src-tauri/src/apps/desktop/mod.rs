mod commands {
    pub mod hosts;
}

pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![commands::hosts::read_hosts])
        .run(tauri::generate_context!())
}
