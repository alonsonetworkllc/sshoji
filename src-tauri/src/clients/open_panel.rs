use std::path::PathBuf;

/// What the user can choose.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Choice {
    File,
    Files,
    Folder,
}

/// Opens the system's file window on the main window. Returns nothing when the user cancels.
#[cfg(target_os = "macos")]
pub async fn pick(app: &tauri::AppHandle, choice: Choice) -> Result<Vec<PathBuf>, &'static str> {
    use block2::RcBlock;
    use objc2::MainThreadMarker;
    use objc2_app_kit::{NSModalResponseOK, NSOpenPanel, NSWindow};
    use tauri::Manager;

    let window = app.get_webview_window("main").ok_or("failed")?;
    let (sender, mut receiver) = tauri::async_runtime::channel(1);
    app.run_on_main_thread(move || {
        let (Some(main), Ok(parent)) = (MainThreadMarker::new(), window.ns_window()) else {
            return;
        };
        // SAFETY: Tauri returns its live NSWindow, and `window` keeps it open during this call.
        let Some(parent) = (unsafe { parent.cast::<NSWindow>().as_ref() }) else {
            return;
        };
        let panel = NSOpenPanel::openPanel(main);
        panel.setCanChooseFiles(choice != Choice::Folder);
        panel.setCanChooseDirectories(choice == Choice::Folder);
        panel.setAllowsMultipleSelection(choice == Choice::Files);
        // Project keys often live in folders such as .devops.
        panel.setShowsHiddenFiles(true);

        let chosen = panel.clone();
        let done = RcBlock::new(move |response| {
            let paths = if response == NSModalResponseOK {
                chosen
                    .URLs()
                    .iter()
                    .filter_map(|url| url.to_file_path())
                    .collect()
            } else {
                Vec::new()
            };
            let _ = sender.try_send(paths);
        });
        panel.beginSheetModalForWindow_completionHandler(parent, &done);
    })
    .map_err(|_| "failed")?;
    receiver.recv().await.ok_or("failed")
}

/// Opens the system's file window. Its own settings decide whether hidden files show.
#[cfg(not(target_os = "macos"))]
pub async fn pick(_: &tauri::AppHandle, choice: Choice) -> Result<Vec<PathBuf>, &'static str> {
    let dialog = rfd::AsyncFileDialog::new();
    let files = match choice {
        Choice::File => dialog.pick_file().await.map(|file| vec![file]),
        Choice::Files => dialog.pick_files().await,
        Choice::Folder => dialog.pick_folder().await.map(|folder| vec![folder]),
    };
    Ok(files
        .unwrap_or_default()
        .iter()
        .map(|file| file.path().to_owned())
        .collect())
}
