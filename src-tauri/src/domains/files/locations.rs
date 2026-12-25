use super::{disk::Disk, types::FileError};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
};

/// Open panes. A copy keeps its own reference, so closing a pane does not break it.
#[derive(Default)]
pub struct Locations(Mutex<HashMap<String, Arc<dyn Disk>>>);

impl Locations {
    pub(super) fn add(&self, disk: Arc<dyn Disk>) -> Option<String> {
        let id = uuid::Uuid::new_v4().to_string();
        self.0.lock().ok()?.insert(id.clone(), disk);
        Some(id)
    }

    pub(super) fn get(&self, id: &str) -> Result<Arc<dyn Disk>, FileError> {
        self.0
            .lock()
            .map_err(|_| FileError::Failed)?
            .get(id)
            .cloned()
            .ok_or(FileError::Closed)
    }

    pub fn close(&self, id: &str) {
        // Ending an SSH session can wait for the server, so do it after releasing the lock.
        let disk = self.0.lock().ok().and_then(|mut disks| disks.remove(id));
        drop(disk);
    }
}
