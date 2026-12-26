use super::types::FileError;
use std::{
    collections::HashMap,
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
    /// The disks in use, by [`Disk::machine`](super::disk::Disk::machine).
    places: Vec<Option<String>>,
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
        places: [Option<&str>; 2],
    ) -> Result<Running<'a>, FileError> {
        self.add(id, &places, false)
    }

    /// Starts a change that nothing else may use the same place during.
    pub(super) fn start_alone<'a>(
        &'a self,
        id: &'a str,
        place: Option<&str>,
    ) -> Result<Running<'a>, FileError> {
        self.add(id, &[place], true)
    }

    fn add<'a>(
        &'a self,
        id: &'a str,
        places: &[Option<&str>],
        alone: bool,
    ) -> Result<Running<'a>, FileError> {
        let mut running = self.running.lock().map_err(|_| FileError::Failed)?;
        if running.contains_key(id) {
            return Err(FileError::Failed);
        }
        if running.values().any(|job| {
            (alone || job.alone)
                && job
                    .places
                    .iter()
                    .any(|place| places.contains(&place.as_deref()))
        }) {
            return Err(FileError::Busy);
        }
        let cancelled = Arc::new(AtomicBool::new(false));
        running.insert(
            id.into(),
            Job {
                cancelled: cancelled.clone(),
                places: places
                    .iter()
                    .map(|place| place.map(str::to_owned))
                    .collect(),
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
