mod commands {
    pub mod hosts;
    pub mod workspace;
}

pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        .manage(crate::domains::hosts::use_cases::preview::Reviews::default())
        .invoke_handler(tauri::generate_handler![
            commands::hosts::read_hosts,
            commands::hosts::read_host_block,
            commands::hosts::preview_host_block,
            commands::hosts::save_host,
            commands::workspace::read_workspace,
            commands::workspace::update_machine,
            commands::workspace::save_annotation,
            commands::workspace::delete_annotation,
            commands::workspace::save_group,
            commands::workspace::delete_group,
            commands::workspace::reassign_machine
        ])
        .run(tauri::generate_context!())
}
