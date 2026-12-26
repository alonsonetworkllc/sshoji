use crate::{
    clients::trash,
    domains::{
        connections::{
            Outcome,
            use_cases::{trust_server::Offers, unlock_key::Passphrases},
        },
        files::{
            copies::Copies,
            locations::Locations,
            types::{
                Change, CopyRequest, CopyResult, DeleteRequest, DeleteResult, Existing, FileError,
                Item, Listing, Opened, Place, Progress,
            },
            use_cases::{copy, create_folder as create, delete, list, open, rename, reveal},
        },
    },
};
use std::path::PathBuf;
use tauri::{Manager, async_runtime::spawn_blocking, ipc::Channel};

fn home() -> Option<PathBuf> {
    std::env::home_dir().filter(|path| path.is_absolute())
}

#[tauri::command]
pub async fn open_location(app: tauri::AppHandle, place: Place) -> Result<Opened, Outcome> {
    let home = home().ok_or(Outcome::Unsupported)?;
    spawn_blocking(move || {
        open::execute(
            &app.state::<Locations>(),
            &app.state::<Passphrases>(),
            &home,
            &place,
        )
        .inspect_err(|outcome| app.state::<Offers>().remember(outcome))
    })
    .await
    .map_err(|_| Outcome::Unsupported)?
}

#[tauri::command]
pub async fn list_folder(
    app: tauri::AppHandle,
    id: String,
    path: String,
) -> Result<Listing, FileError> {
    spawn_blocking(move || list::execute(&app.state::<Locations>(), &id, &path))
        .await
        .map_err(|_| FileError::Failed)?
}

#[tauri::command]
pub async fn reveal_item(app: tauri::AppHandle, id: String, path: String) -> Result<(), FileError> {
    spawn_blocking(move || reveal::execute(&app.state::<Locations>(), &id, &path))
        .await
        .map_err(|_| FileError::Failed)?
}

#[tauri::command]
#[expect(clippy::too_many_arguments, reason = "the webview names each argument")]
pub async fn copy_items(
    app: tauri::AppHandle,
    id: String,
    from: String,
    paths: Vec<String>,
    to: String,
    folder: String,
    existing: Existing,
    progress: Channel<Progress>,
) -> Result<CopyResult, FileError> {
    let home = home().ok_or(FileError::Failed)?;
    let request = CopyRequest {
        id,
        from,
        paths,
        to,
        folder,
        existing,
    };
    spawn_blocking(move || {
        copy::execute(
            &app.state::<Locations>(),
            &app.state::<Copies>(),
            &home,
            &request,
            |update| {
                let _ = progress.send(update);
            },
        )
    })
    .await
    .map_err(|_| FileError::Failed)?
}

#[tauri::command]
pub async fn delete_items(
    app: tauri::AppHandle,
    id: String,
    location: String,
    items: Vec<Item>,
    confirmed: bool,
    progress: Channel<Progress>,
) -> Result<DeleteResult, FileError> {
    let home = home().ok_or(FileError::Failed)?;
    let request = DeleteRequest {
        id,
        location,
        items,
        confirmed,
    };
    spawn_blocking(move || {
        delete::execute(
            &app.state::<Locations>(),
            &app.state::<Copies>(),
            &home,
            &request,
            |path| trash::put(path).map_err(|_| FileError::Trash),
            |update| {
                let _ = progress.send(update);
            },
        )
    })
    .await
    .map_err(|_| FileError::Failed)?
}

#[tauri::command]
pub async fn rename_item(
    app: tauri::AppHandle,
    location: String,
    item: Item,
    name: String,
    confirmed: bool,
) -> Result<Change, FileError> {
    let home = home().ok_or(FileError::Failed)?;
    spawn_blocking(move || {
        rename::execute(
            &app.state::<Locations>(),
            &app.state::<Copies>(),
            &home,
            &location,
            &item,
            &name,
            confirmed,
        )
    })
    .await
    .map_err(|_| FileError::Failed)?
}

#[tauri::command]
pub async fn create_folder(
    app: tauri::AppHandle,
    location: String,
    item: Item,
    confirmed: bool,
) -> Result<Change, FileError> {
    let home = home().ok_or(FileError::Failed)?;
    spawn_blocking(move || {
        create::execute(
            &app.state::<Locations>(),
            &home,
            &location,
            &item,
            confirmed,
        )
    })
    .await
    .map_err(|_| FileError::Failed)?
}

/// Stops a deletion as well.
#[tauri::command]
pub async fn cancel_copy(app: tauri::AppHandle, id: String) {
    let _ = spawn_blocking(move || app.state::<Copies>().cancel(&id)).await;
}

#[tauri::command]
pub async fn close_location(app: tauri::AppHandle, id: String) {
    let _ = spawn_blocking(move || app.state::<Locations>().close(&id)).await;
}
