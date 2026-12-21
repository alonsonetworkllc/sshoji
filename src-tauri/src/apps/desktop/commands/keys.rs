use crate::domains::{
    hosts::use_cases::read,
    keys::{types::Inventory, use_cases::inventory},
};
use std::{path::PathBuf, sync::Mutex};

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
