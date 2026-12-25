mod commands {
    pub mod connections;
    pub mod files;
    pub mod hosts;
    pub mod keys;
    pub mod workspace;
}

use crate::domains::files::copies::Copies;
use tauri::Manager;

pub fn run() -> tauri::Result<()> {
    tauri::Builder::default()
        .manage(crate::domains::hosts::use_cases::preview::Reviews::default())
        .manage(commands::keys::Locations::default())
        .manage(crate::domains::keys::use_cases::import::Imports::default())
        .manage(crate::domains::keys::use_cases::trash::Reviews::default())
        .manage(crate::domains::files::locations::Locations::default())
        .manage(Copies::default())
        .on_window_event(commands::keys::drop_keys)
        .invoke_handler(tauri::generate_handler![
            commands::hosts::read_hosts,
            commands::connections::test_connection,
            commands::connections::test_host_draft,
            commands::files::open_location,
            commands::files::list_folder,
            commands::files::reveal_item,
            commands::files::copy_items,
            commands::files::cancel_copy,
            commands::files::close_location,
            commands::hosts::preview_delete_host,
            commands::keys::read_keys,
            commands::keys::choose_key_folder,
            commands::keys::choose_key_file,
            commands::keys::choose_key_import,
            commands::keys::import_key,
            commands::keys::generate_key,
            commands::keys::fix_key_permissions,
            commands::keys::preview_trash_key,
            commands::keys::trash_key,
            commands::hosts::read_host_block,
            commands::hosts::preview_host_block,
            commands::hosts::save_host,
            commands::workspace::read_workspace,
            commands::workspace::update_machine,
            commands::workspace::update_key,
            commands::workspace::add_group_items,
            commands::workspace::save_annotation,
            commands::workspace::delete_annotation,
            commands::workspace::save_group,
            commands::workspace::delete_group,
            commands::workspace::reassign_machine
        ])
        .build(tauri::generate_context!())?
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                app.state::<Copies>()
                    .stop(std::time::Duration::from_secs(3));
            }
        });
    Ok(())
}
