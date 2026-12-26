use crate::{
    clients::open_panel::{self, Choice},
    domains::{
        connections::use_cases::{trust_server::Offers, unlock_key::Passphrases},
        hosts::use_cases::read,
        keys::{
            types::Inventory,
            use_cases::{
                choose, generate,
                import::{ImportResult, Imports},
                install::{Failure, Installs, Opened, Problem, Review, Target},
                inventory, permissions, trash,
            },
        },
        workspace::use_cases::key_folders,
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
    let paths = open_panel::pick(&app, Choice::Files).await?;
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
        let inventory = inventory::execute(&home, &report, &[], &[]);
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
        selected.retain(|path| *path != moved);
        Ok(())
    })
    .await
    .map_err(|_| "failed")?
}

/// Signs in to a host and lists the users who can get a listed key.
#[tauri::command]
pub async fn open_key_install(
    app: tauri::AppHandle,
    revision: String,
    row: usize,
    identity: Option<String>,
    key: String,
) -> Result<Opened, Problem> {
    let data = app.path().app_data_dir().map_err(|_| Failure::Failed)?;
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or(Failure::Failed)?;
    let target = Target {
        revision,
        row,
        identity,
        key,
    };
    tauri::async_runtime::spawn_blocking(move || {
        let locations = app.state::<Locations>();
        let files = locations.0.lock().map_err(|_| Failure::Failed)?.clone();
        let folders = key_folders::list(&data).unwrap_or_default();
        app.state::<Installs>()
            .open(
                &app.state::<Passphrases>(),
                &home,
                &target,
                &files,
                &folders,
            )
            .inspect_err(|problem| {
                if let Problem::Connection(outcome) = problem {
                    app.state::<Offers>().remember(outcome);
                }
            })
    })
    .await
    .map_err(|_| Failure::Failed)?
}

#[tauri::command]
pub async fn review_key_install(
    app: tauri::AppHandle,
    id: String,
    user: String,
) -> Result<Review, Failure> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Installs>().review(&id, &user))
        .await
        .map_err(|_| Failure::Failed)?
}

/// Adds the key for the user that was reviewed last.
#[tauri::command]
pub async fn install_key(app: tauri::AppHandle, id: String) -> Result<(), Failure> {
    tauri::async_runtime::spawn_blocking(move || app.state::<Installs>().execute(&id))
        .await
        .map_err(|_| Failure::Failed)?
}

#[tauri::command]
pub async fn close_key_install(app: tauri::AppHandle, id: String) {
    let _ = tauri::async_runtime::spawn_blocking(move || app.state::<Installs>().close(&id)).await;
}

/// Files chosen this session.
#[derive(Default)]
pub struct Locations(Mutex<Vec<PathBuf>>);

impl Locations {
    fn remember(&self, chosen: Vec<PathBuf>) -> Result<bool, &'static str> {
        let Some(path) = chosen.into_iter().next() else {
            return Ok(false);
        };
        let mut selected = self.0.lock().map_err(|_| "failed")?;
        if !selected.contains(&path) {
            selected.push(path);
        }
        Ok(true)
    }
}

#[tauri::command]
pub async fn choose_key_file(
    app: tauri::AppHandle,
    locations: tauri::State<'_, Locations>,
) -> Result<bool, &'static str> {
    locations.remember(open_panel::pick(&app, Choice::File).await?)
}

/// Returns the path to assign to a host. The key stays where it is.
#[tauri::command]
pub async fn choose_identity(app: tauri::AppHandle) -> Result<Option<String>, &'static str> {
    let Some(path) = open_panel::pick(&app, Choice::File).await?.pop() else {
        return Ok(None);
    };
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or("failed")?;
    tauri::async_runtime::spawn_blocking(move || choose::execute(&home, &path).map(Some))
        .await
        .map_err(|_| "failed")?
}

/// Saves a folder so its keys are listed every time.
#[tauri::command]
pub async fn choose_key_folder(app: tauri::AppHandle) -> Result<bool, &'static str> {
    let Some(path) = open_panel::pick(&app, Choice::Folder).await?.pop() else {
        return Ok(false);
    };
    let data = app.path().app_data_dir().map_err(|_| "failed")?;
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or("failed")?;
    let folder = inventory::display(&home, &path).ok_or("failed")?;
    tauri::async_runtime::spawn_blocking(move || key_folders::remember(&data, &folder))
        .await
        .map_err(|_| "failed")?
        .map_err(|_| "failed")?;
    Ok(true)
}

/// Stops listing a folder's keys. Leaves the folder alone.
#[tauri::command]
pub async fn forget_key_folder(app: tauri::AppHandle, path: String) -> Result<(), &'static str> {
    let data = app.path().app_data_dir().map_err(|_| "failed")?;
    tauri::async_runtime::spawn_blocking(move || key_folders::forget(&data, &path))
        .await
        .map_err(|_| "failed")?
        .map_err(|_| "failed")
}

#[tauri::command]
pub async fn read_keys(
    app: tauri::AppHandle,
    locations: tauri::State<'_, Locations>,
) -> Result<Inventory, &'static str> {
    let data = app.path().app_data_dir().map_err(|_| "failed")?;
    let home = std::env::home_dir()
        .filter(|path| path.is_absolute())
        .ok_or("homeUnavailable")?;
    let selected = locations.0.lock().map_err(|_| "failed")?.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let report = read::execute(&home);
        // Without its saved folders the list still works, but says it is incomplete.
        let folders = key_folders::list(&data);
        let mut keys =
            inventory::execute(&home, &report, &selected, folders.as_deref().unwrap_or(&[]));
        keys.partial |= folders.is_err();
        keys
    })
    .await
    .map_err(|_| "failed")
}
