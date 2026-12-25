use super::types::FileError;
use std::{
    collections::HashMap,
    sync::{
        Arc, Condvar, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};

/// Running copies by the id their caller chose.
#[derive(Default)]
pub struct Copies {
    running: Mutex<HashMap<String, Arc<AtomicBool>>>,
    ended: Condvar,
}

pub(super) struct Running<'a> {
    copies: &'a Copies,
    id: &'a str,
    pub cancelled: Arc<AtomicBool>,
}

impl Copies {
    pub(super) fn start<'a>(&'a self, id: &'a str) -> Result<Running<'a>, FileError> {
        let mut running = self.running.lock().map_err(|_| FileError::Failed)?;
        if running.contains_key(id) {
            return Err(FileError::Failed);
        }
        let cancelled = Arc::new(AtomicBool::new(false));
        running.insert(id.into(), cancelled.clone());
        Ok(Running {
            copies: self,
            id,
            cancelled,
        })
    }

    pub fn cancel(&self, id: &str) {
        if let Ok(running) = self.running.lock()
            && let Some(cancelled) = running.get(id)
        {
            cancelled.store(true, Ordering::Relaxed);
        }
    }

    /// Cancels every copy and gives them up to `limit` to remove their temporary files.
    pub fn stop(&self, limit: Duration) {
        if let Ok(running) = self.running.lock() {
            for cancelled in running.values() {
                cancelled.store(true, Ordering::Relaxed);
            }
            let _ = self
                .ended
                .wait_timeout_while(running, limit, |running| !running.is_empty());
        }
    }
}

impl Drop for Running<'_> {
    fn drop(&mut self) {
        if let Ok(mut running) = self.copies.running.lock() {
            running.remove(self.id);
        }
        self.copies.ended.notify_all();
    }
}
