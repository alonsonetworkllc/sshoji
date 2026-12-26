use super::types::FileError;
use std::{
    collections::HashMap,
    net::SocketAddr,
    sync::{
        Arc, Condvar, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::Duration,
};

/// Running copies, deletions and renames by the id their caller chose.
#[derive(Default)]
pub struct Copies {
    running: Mutex<HashMap<String, Job>>,
    ended: Condvar,
}

struct Job {
    cancelled: Arc<AtomicBool>,
    /// The disks in use, by [`Disk::address`](super::disk::Disk::address).
    places: Vec<Option<SocketAddr>>,
    alone: bool,
}

pub(super) struct Running<'a> {
    copies: &'a Copies,
    id: &'a str,
    pub cancelled: Arc<AtomicBool>,
}

impl Copies {
    /// Starts a copy, which can share its places with other copies.
    pub(super) fn start<'a>(
        &'a self,
        id: &'a str,
        places: [Option<SocketAddr>; 2],
    ) -> Result<Running<'a>, FileError> {
        self.add(id, places.into(), false)
    }

    /// Starts a change that nothing else may use the same place during.
    pub(super) fn start_alone<'a>(
        &'a self,
        id: &'a str,
        place: Option<SocketAddr>,
    ) -> Result<Running<'a>, FileError> {
        self.add(id, vec![place], true)
    }

    fn add<'a>(
        &'a self,
        id: &'a str,
        places: Vec<Option<SocketAddr>>,
        alone: bool,
    ) -> Result<Running<'a>, FileError> {
        let mut running = self.running.lock().map_err(|_| FileError::Failed)?;
        if running.contains_key(id) {
            return Err(FileError::Failed);
        }
        if running.values().any(|job| {
            (alone || job.alone) && job.places.iter().any(|place| places.contains(place))
        }) {
            return Err(FileError::Busy);
        }
        let cancelled = Arc::new(AtomicBool::new(false));
        running.insert(
            id.into(),
            Job {
                cancelled: cancelled.clone(),
                places,
                alone,
            },
        );
        Ok(Running {
            copies: self,
            id,
            cancelled,
        })
    }

    pub fn cancel(&self, id: &str) {
        if let Ok(running) = self.running.lock()
            && let Some(job) = running.get(id)
        {
            job.cancelled.store(true, Ordering::Relaxed);
        }
    }

    /// Cancels everything and gives it up to `limit` to end, so copies remove their temporary files.
    pub fn stop(&self, limit: Duration) {
        if let Ok(running) = self.running.lock() {
            for job in running.values() {
                job.cancelled.store(true, Ordering::Relaxed);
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
