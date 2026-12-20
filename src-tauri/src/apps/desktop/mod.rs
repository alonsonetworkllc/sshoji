mod commands {
    pub mod hosts;
}

pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        .manage(crate::domains::hosts::use_cases::preview::Reviews::default())
        .invoke_handler(tauri::generate_handler![
            commands::hosts::read_hosts,
            commands::hosts::read_host_block,
            commands::hosts::preview_host_block,
            commands::hosts::save_host
        ])
        .run(tauri::generate_context!())
}
