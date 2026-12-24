use super::super::super::types::{EditError, Source};

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
pub(crate) use macos::no_grants;
#[cfg(any(target_os = "linux", target_os = "macos"))]
mod unix;
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
pub(crate) use unix::private;
#[cfg(any(target_os = "linux", target_os = "macos"))]
pub use unix::{check, replace};

#[cfg(not(any(target_os = "linux", target_os = "macos")))]
pub fn check(_: &std::path::Path, _: &Source) -> Result<(), EditError> {
    Err(EditError::ReadOnly)
}

#[cfg(not(any(target_os = "linux", target_os = "macos")))]
pub fn replace(
    _: &std::path::Path,
    _: &Source,
    _: &str,
    _: &str,
) -> Result<Option<String>, EditError> {
    Err(EditError::ReadOnly)
}

#[cfg(all(test, any(target_os = "linux", target_os = "macos")))]
mod tests;
