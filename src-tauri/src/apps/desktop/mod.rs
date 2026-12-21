mod commands {
    pub mod hosts;
    pub mod keys;
    pub mod workspace;
}

pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        .manage(crate::domains::hosts::use_cases::preview::Reviews::default())
        .manage(commands::keys::Locations::default())
        .manage(crate::domains::keys::use_cases::import::Imports::default())
        .on_window_event(commands::keys::drop_keys)
        .invoke_handler(tauri::generate_handler![
            commands::hosts::read_hosts,
            commands::keys::read_keys,
            commands::keys::choose_key_folder,
            commands::keys::choose_key_file,
            commands::keys::choose_key_import,
            commands::keys::import_key,
            commands::keys::generate_key,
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
