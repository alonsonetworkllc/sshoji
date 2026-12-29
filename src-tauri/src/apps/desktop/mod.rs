mod commands {
    pub mod connections;
    pub mod files;
    pub mod forwards;
    pub mod hosts;
    pub mod keys;
    pub mod terminals;
    pub mod workspace;
}
mod window;

use std::sync::Arc;

use crate::domains::{
    connections::use_cases::unlock_key::Passphrases, files::copies::Copies,
    forwards::running::Forwards,
};
use tauri::{Emitter, Manager};

pub fn run() -> tauri::Result<()> {
    #[cfg(all(target_os = "linux", not(debug_assertions)))]
    if window::detach() {
        return Ok(());
    }
    let builder = tauri::Builder::default();
    #[cfg(target_os = "linux")]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
        window::show(app);
    }));
    let app = builder
        .manage(crate::domains::hosts::use_cases::preview::Reviews::default())
        .manage(crate::domains::connections::use_cases::trust_server::Offers::default())
        .manage(Passphrases::default())
        .manage(commands::keys::Locations::default())
        .manage(crate::domains::keys::use_cases::import::Imports::default())
        .manage(crate::domains::keys::use_cases::install::Installs::default())
        .manage(crate::domains::keys::use_cases::trash::Reviews::default())
        .manage(crate::domains::files::locations::Locations::default())
        .manage(Copies::default())
        .setup(|app| {
            let handle = app.handle().clone();
            app.manage(Arc::new(Forwards::new("ssh", move |statuses| {
                let _ = handle.emit_to("main", "forwards-changed", statuses);
            })));
            Ok(())
        })
        .on_window_event(commands::keys::drop_keys)
        .invoke_handler(tauri::generate_handler![
            commands::hosts::read_hosts,
            commands::connections::ping_host,
            commands::connections::test_connection,
            commands::connections::test_host_draft,
            commands::connections::trust_server,
            commands::connections::replace_server_key,
            commands::connections::unlock_key,
            commands::forwards::save_forward,
            commands::forwards::delete_forward,
            commands::forwards::set_forward_favorite,
            commands::forwards::start_forward,
            commands::forwards::stop_forward,
            commands::forwards::test_forward,
            commands::forwards::read_forwards,
            commands::terminals::connect_hosts,
            commands::terminals::read_settings,
            commands::terminals::save_settings,
            commands::files::open_location,
            commands::files::list_folder,
            commands::files::reveal_item,
            commands::files::copy_items,
            commands::files::delete_items,
            commands::files::rename_item,
            commands::files::create_folder,
            commands::files::cancel_copy,
            commands::files::close_location,
            commands::hosts::preview_delete_hosts,
            commands::keys::read_keys,
            commands::keys::choose_key_folder,
            commands::keys::forget_key_folder,
            commands::keys::choose_key_file,
            commands::keys::choose_identity,
            commands::keys::choose_key_import,
            commands::keys::import_key,
            commands::keys::generate_key,
            commands::keys::fix_key_permissions,
            commands::keys::preview_trash_keys,
            commands::keys::trash_keys,
            commands::keys::open_key_install,
            commands::keys::review_key_install,
            commands::keys::install_key,
            commands::keys::close_key_install,
            commands::hosts::read_host_block,
            commands::hosts::preview_host_block,
            commands::hosts::read_versions,
            commands::hosts::preview_restore,
            commands::hosts::save_host,
            commands::workspace::read_workspace,
            commands::workspace::update_machine,
            commands::workspace::set_favorite,
            commands::workspace::set_icon,
            commands::workspace::remove_group_items,
            commands::workspace::update_key,
            commands::workspace::add_group_items,
            commands::workspace::save_annotation,
            commands::workspace::delete_annotation,
            commands::workspace::save_group,
            commands::workspace::delete_group,
            commands::workspace::reassign_machine,
            commands::workspace::delete_machine
        ])
        .build(tauri::generate_context!())?;
    // `run` creates the windows, so they open in the saved theme.
    commands::terminals::restore_theme(app.handle());
    app.run(|app, event| match event {
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen { .. } => window::show(app),
        tauri::RunEvent::Exit => {
            app.state::<Passphrases>().clear();
            app.state::<Arc<Forwards>>().close();
            app.state::<Copies>()
                .stop(std::time::Duration::from_secs(3));
        }
        _ => {}
    });
    Ok(())
}
