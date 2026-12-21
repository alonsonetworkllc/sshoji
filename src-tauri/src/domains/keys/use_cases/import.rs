use std::path::Path;

use serde::Serialize;

#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
mod native;
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
pub use native::Imports;
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
use native::Status;
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
pub(super) use native::safe_name;

#[derive(Clone, Serialize)]
pub struct ImportResult {
    source: String,
    destination: Option<String>,
    id: Option<String>,
    status: Status,
    fingerprint: Option<String>,
}

#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
#[derive(Clone, Serialize)]
#[serde(rename_all = "lowercase")]
enum Status {
    Unavailable,
}

impl ImportResult {
    pub(crate) fn unavailable(source: &Path) -> Self {
        Self {
            source: source.to_string_lossy().into_owned(),
            destination: None,
            id: None,
            status: Status::Unavailable,
            fingerprint: None,
        }
    }
}

#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
#[derive(Default)]
pub struct Imports;

#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
impl Imports {
    pub fn start(&self, _: &Path, source: &Path) -> ImportResult {
        ImportResult::unavailable(source)
    }

    pub fn resolve(&self, _: &Path, _: &str, _: Option<&str>) -> ImportResult {
        ImportResult::unavailable(Path::new(""))
    }
}
