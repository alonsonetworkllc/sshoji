use std::path::{Path, PathBuf};

#[cfg(target_os = "macos")]
use crate::domains::{
    hosts::{private, selection::literal_path, types::Status as ConfigStatus, use_cases::read},
    keys::{
        probe,
        types::{Kind, Status},
        use_cases::{import::safe_name, inventory},
    },
};

#[cfg(all(test, target_os = "macos"))]
mod tests;

#[derive(Default)]
pub struct Reviews {
    #[cfg(target_os = "macos")]
    pending: std::sync::Mutex<Option<(String, Review)>>,
}

#[cfg(target_os = "macos")]
struct Review {
    path: PathBuf,
    revision: String,
    file: (u64, u64),
    digest: [u8; 32],
    fingerprint: Option<String>,
}

#[cfg(target_os = "macos")]
impl Review {
    fn prepare(home: &Path, label: &str, revision: &str) -> Result<Self, &'static str> {
        use sha2::{Digest, Sha256};
        use std::os::unix::fs::MetadataExt;

        let name = label
            .strip_prefix("~/.ssh/")
            .filter(|name| safe_name(name))
            .ok_or("outside")?;
        let path = home.join(".ssh").join(name);
        let report = read::execute(home);
        if report.revision != revision {
            return Err("changed");
        }
        if !matches!(
            report.status,
            ConfigStatus::Ready | ConfigStatus::Empty | ConfigStatus::Missing
        ) || !report.diagnostics.is_empty()
        {
            return Err("incomplete");
        }
        let inventory = inventory::execute(home, &report, &[], &[]);
        if inventory.partial
            || inventory
                .keys
                .iter()
                .any(|entry| entry.status == Status::Unresolved)
        {
            return Err("incomplete");
        }
        let (opened, bytes) = probe::load(&path).map_err(|_| "unsafe")?;
        let metadata = opened.metadata().map_err(|_| "unsafe")?;
        let file = (metadata.dev(), metadata.ino());
        // Distinct spellings can name the same file on a case-insensitive volume.
        for linked in inventory.keys.iter().filter(|key| !key.links.is_empty()) {
            if linked.path == label {
                return Err("assigned");
            }
            if linked.status == Status::Missing {
                continue;
            }
            let source = literal_path(home, &linked.path).ok_or("incomplete")?;
            let parent =
                probe::directory(source.parent().ok_or("incomplete")?).map_err(|_| "incomplete")?;
            let (_, id) = parent
                .dir
                .file(source.file_name().ok_or("incomplete")?)
                .map_err(|_| "incomplete")?;
            if id == file {
                return Err("assigned");
            }
        }
        if report.sources.iter().any(|source| source.id == Some(file)) {
            return Err("unsafe");
        }
        let mut entry = probe::empty(String::new());
        let text = std::str::from_utf8(&bytes).map_err(|_| "unsafe")?;
        probe::classify(text.trim(), &mut entry);
        if !matches!(entry.kind, Kind::Private | Kind::Public)
            || !matches!(entry.status, Status::Available | Status::Locked)
        {
            return Err("unsafe");
        }
        let parent = probe::directory(home).map_err(|_| "unsafe")?;
        private::check_destination(parent.dir, name, file).map_err(|_| "unsafe")?;
        Ok(Self {
            path,
            revision: report.revision,
            file,
            digest: Sha256::digest(&*bytes).into(),
            fingerprint: entry.fingerprint,
        })
    }

    fn check_reference(&self, url: &objc2_foundation::NSURL) -> Result<(), &'static str> {
        use std::os::unix::fs::MetadataExt;

        let path = url
            .filePathURL()
            .and_then(|value| value.to_file_path())
            .ok_or("changed")?;
        let metadata = path.symlink_metadata().map_err(|_| "changed")?;
        if path != self.path || (metadata.dev(), metadata.ino()) != self.file {
            return Err("changed");
        }
        Ok(())
    }

    fn verify(&self, home: &Path) -> Result<(), &'static str> {
        let label = inventory::display(home, &self.path).ok_or("changed")?;
        let current = Self::prepare(home, &label, &self.revision)?;
        if current.file != self.file || current.digest != self.digest {
            return Err("changed");
        }
        Ok(())
    }
}

#[cfg(target_os = "macos")]
impl Reviews {
    pub fn preview(
        &self,
        home: &Path,
        path: &str,
        revision: &str,
        fingerprint: Option<&str>,
    ) -> Result<String, &'static str> {
        let mut pending = self.pending.lock().map_err(|_| "failed")?;
        *pending = None;
        let review = Review::prepare(home, path, revision)?;
        if review.fingerprint.as_deref() != fingerprint {
            return Err("changed");
        }
        let id = uuid::Uuid::new_v4().to_string();
        *pending = Some((id.clone(), review));
        Ok(id)
    }

    pub fn execute(&self, home: &Path, id: &str) -> Result<PathBuf, &'static str> {
        use objc2_foundation::{NSFileManager, NSURL};

        let mut pending = self.pending.lock().map_err(|_| "failed")?;
        if pending.as_ref().is_none_or(|(token, _)| token != id) {
            return Err("changed");
        }
        let (_, review) = pending.take().ok_or("changed")?;
        let url = NSURL::from_file_path(&review.path)
            .and_then(|url| url.fileReferenceURL())
            .ok_or("changed")?;
        review.verify(home)?;
        review.check_reference(&url)?;
        NSFileManager::defaultManager()
            .trashItemAtURL_resultingItemURL_error(&url, None)
            .map_err(|_| "failed")?;
        Ok(review.path)
    }
}

#[cfg(not(target_os = "macos"))]
impl Reviews {
    pub fn preview(
        &self,
        _: &Path,
        _: &str,
        _: &str,
        _: Option<&str>,
    ) -> Result<String, &'static str> {
        Err("unavailable")
    }
    pub fn execute(&self, _: &Path, _: &str) -> Result<PathBuf, &'static str> {
        Err("unavailable")
    }
}
