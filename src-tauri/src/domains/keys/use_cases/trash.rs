use std::path::{Path, PathBuf};

#[cfg(any(target_os = "macos", target_os = "linux"))]
use crate::domains::{
    hosts::{private, selection::literal_path, types::Status as ConfigStatus, use_cases::read},
    keys::{
        probe,
        types::{Kind, Status},
        use_cases::{import::safe_name, inventory},
    },
};

#[cfg(all(test, any(target_os = "macos", target_os = "linux")))]
mod tests;

#[derive(Default)]
pub struct Reviews {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    pending: std::sync::Mutex<Option<(String, Vec<Review>)>>,
}

/// A key as the user saw it in the list.
#[derive(serde::Deserialize)]
pub struct Listed {
    pub path: String,
    pub fingerprint: Option<String>,
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
struct Review {
    path: PathBuf,
    revision: String,
    file: (u64, u64),
    digest: [u8; 32],
    fingerprint: Option<String>,
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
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

    #[cfg(target_os = "macos")]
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

    #[cfg(target_os = "macos")]
    fn discard(&self, home: &Path) -> Result<(), &'static str> {
        let url = objc2_foundation::NSURL::from_file_path(&self.path)
            .and_then(|url| url.fileReferenceURL())
            .ok_or("changed")?;
        self.verify(home)?;
        self.check_reference(&url)?;
        crate::clients::trash::put_url(&url)
    }

    #[cfg(target_os = "linux")]
    fn discard(&self, home: &Path) -> Result<(), &'static str> {
        self.verify(home)?;
        crate::clients::trash::put(&self.path)
    }
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
impl Reviews {
    pub fn preview(
        &self,
        home: &Path,
        keys: &[Listed],
        revision: &str,
    ) -> Result<String, &'static str> {
        let mut pending = self.pending.lock().map_err(|_| "failed")?;
        *pending = None;
        let mut reviews = Vec::with_capacity(keys.len());
        for key in keys {
            let review = Review::prepare(home, &key.path, revision)?;
            if review.fingerprint != key.fingerprint {
                return Err("changed");
            }
            reviews.push(review);
        }
        let id = uuid::Uuid::new_v4().to_string();
        *pending = Some((id.clone(), reviews));
        Ok(id)
    }

    /// Check every reviewed key, then move them one by one and report each that moved.
    pub fn execute(
        &self,
        home: &Path,
        id: &str,
        mut moved: impl FnMut(&Path),
    ) -> Result<(), &'static str> {
        let mut pending = self.pending.lock().map_err(|_| "failed")?;
        if pending.as_ref().is_none_or(|(token, _)| token != id) {
            return Err("changed");
        }
        let (_, reviews) = pending.take().ok_or("changed")?;
        // One changed key must stop the move before any other key leaves its folder.
        if reviews.len() > 1 {
            for review in &reviews {
                review.verify(home)?;
            }
        }
        for review in &reviews {
            review.discard(home)?;
            moved(&review.path);
        }
        Ok(())
    }
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
impl Reviews {
    pub fn preview(&self, _: &Path, _: &[Listed], _: &str) -> Result<String, &'static str> {
        Err("unavailable")
    }
    pub fn execute(&self, _: &Path, _: &str, _: impl FnMut(&Path)) -> Result<(), &'static str> {
        Err("unavailable")
    }
}
