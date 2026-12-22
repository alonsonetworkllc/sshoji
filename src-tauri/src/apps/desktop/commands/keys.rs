use crate::domains::{
    hosts::use_cases::read,
    keys::{
        types::Inventory,
        use_cases::{
            generate,
            import::{ImportResult, Imports},
            inventory, permissions, trash,
        },
    },
};
use std::{path::PathBuf, sync::Mutex};
use tauri::{DragDropEvent, Emitter, Manager, WindowEvent};

fn import_files(app: &tauri::AppHandle, paths: Vec<PathBuf>) -> Vec<ImportResult> {
    let home = std::env::home_dir().filter(|path| path.is_absolute());
    let imports = app.state::<Imports>();
    paths
        .iter()
        .map(|path| match &home {
            Some(home) => imports.start(home, path),
            None => ImportResult::unavailable(path),
        })
        .collect()
}

pub fn drop_keys(window: &tauri::Window, event: &WindowEvent) {
    if window.label() == "main"
        && let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event
    {
        let app = window.app_handle().clone();
        let paths = paths.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let results = import_files(&app, paths);
            let _ = app.emit_to("main", "key-import", results);
        });
    }
}

#[tauri::command]
pub async fn choose_key_import(app: tauri::AppHandle) -> Result<Vec<ImportResult>, &'static str> {
    let Some(files) = rfd::AsyncFileDialog::new().pick_files().await else {
        return Ok(Vec::new());
    };
    let paths = files.iter().map(|file| file.path().to_owned()).collect();
    tauri::async_runtime::spawn_blocking(move || import_files(&app, paths))
        .await
        .map_err(|_| "failed")
}

#[tauri::command]
pub async fn import_key(
    app: tauri::AppHandle,
    id: String,
    name: Option<String>,
) -> Result<ImportResult, &'static str> {
    tauri::async_runtime::spawn_blocking(move || {
        match std::env::home_dir().filter(|path| path.is_absolute()) {
            Some(home) => app.state::<Imports>().resolve(&home, &id, name.as_deref()),
            None => ImportResult::unavailable(std::path::Path::new("")),
        }
    })
    .await
    .map_err(|_| "failed")
}

/// Create a key pair without sending private material back to the webview.
#[tauri::command]
pub async fn generate_key(
    name: String,
    comment: String,
    passphrase: String,
    allow_empty: bool,
    algorithm: String,
    format: String,
) -> Result<generate::Generated, &'static str> {
    let passphrase = zeroize::Zeroizing::new(passphrase);
    tauri::async_runtime::spawn_blocking(move || {
        let home = std::env::home_dir()
            .filter(|path| path.is_absolute())
            .ok_or("unavailable")?;
        generate::execute(
            &home,
            &name,
            &comment,
            &passphrase,
            allow_empty,
            &algorithm,
            &format,
        )
    })
    .await
    .map_err(|_| "failed")?
}

#[tauri::command]
pub async fn fix_key_permissions(path: String) -> Result<(), &'static str> {
    tauri::async_runtime::spawn_blocking(move || {
        let home = std::env::home_dir()
            .filter(|path| path.is_absolute())
            .ok_or("unavailable")?;
        let actual = crate::domains::hosts::selection::literal_path(&home, &path)
            .filter(|file| file.starts_with(home.join(".ssh")))
            .ok_or("unsafe")?;
        let report = read::execute(&home);
        let inventory = inventory::execute(&home, &report, &[]);
        let found = inventory.keys.iter().any(|entry| {
            entry.path == path
                && entry.kind == crate::domains::keys::types::Kind::Private
                && entry.status == crate::domains::keys::types::Status::Unsafe
        });
        if !found {
            return Err("unsafe");
        }
        permissions::execute(&actual)
    })
    .await
    .map_err(|_| "failed")?
}

#[tauri::command]
pub async fn preview_trash_key(
    app: tauri::AppHandle,
    path: String,
    revision: String,
    fingerprint: Option<String>,
) -> Result<String, &'static str> {
    tauri::async_runtime::spawn_blocking(move || {
        let home = std::env::home_dir()
            .filter(|path| path.is_absolute())
            .ok_or("unavailable")?;
        app.state::<trash::Reviews>()
            .preview(&home, &path, &revision, fingerprint.as_deref())
    })
    .await
    .map_err(|_| "failed")?
}

#[tauri::command]
pub async fn trash_key(app: tauri::AppHandle, id: String) -> Result<(), &'static str> {
    let data = app.path().app_data_dir().map_err(|_| "unavailable")?;
    tauri::async_runtime::spawn_blocking(move || {
        let home = std::env::home_dir()
            .filter(|path| path.is_absolute())
            .ok_or("unavailable")?;
        let _guard = crate::domains::workspace_guard(&data).map_err(|_| "busy")?;
        let locations = app.state::<Locations>();
        let mut selected = locations.0.lock().map_err(|_| "failed")?;
        let moved = app.state::<trash::Reviews>().execute(&home, &id)?;
        selected.retain(|(path, _)| *path != moved);
        Ok(())
    })
    .await
    .map_err(|_| "failed")?
}

#[derive(Default)]
pub struct Locations(Mutex<Vec<(PathBuf, bool)>>);

impl Locations {
    fn remember(
        &self,
        choice: Option<rfd::FileHandle>,
        directory: bool,
    ) -> Result<bool, &'static str> {
        let Some(choice) = choice else {
            return Ok(false);
        };
        let mut selected = self.0.lock().map_err(|_| "failed")?;
        let entry = (choice.path().to_owned(), directory);
        if !selected.contains(&entry) {
            selected.push(entry);
        }
        Ok(true)
    }
}

#[tauri::command]
pub async fn choose_key_file(locations: tauri::State<'_, Locations>) -> Result<bool, &'static str> {
    let choice = rfd::AsyncFileDialog::new().pick_file().await;
    locations.remember(choice, false)
}

#[tauri::command]
pub async fn choose_key_folder(
    locations: tauri::State<'_, Locations>,
) -> Result<bool, &'static str> {
    let choice = rfd::AsyncFileDialog::new().pick_folder().await;
    locations.remember(choice, true)
}

#[tauri::command]
pub async fn read_keys(locations: tauri::State<'_, Locations>) -> Result<Inventory, &'static str> {
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or("homeUnavailable")?;
    let selected = locations.0.lock().map_err(|_| "failed")?.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let report = read::execute(&home);
        inventory::execute(&home, &report, &selected)
    })
    .await
    .map_err(|_| "failed")
}
