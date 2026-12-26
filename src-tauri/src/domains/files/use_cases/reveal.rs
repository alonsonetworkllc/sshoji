use crate::domains::files::{locations::Locations, types::FileError};
use std::path::Path;

/// Shows an item of this computer in Finder or the Linux file manager. A host's files have no place
/// there.
pub fn execute(locations: &Locations, id: &str, path: &str) -> Result<(), FileError> {
    let disk = locations.get(id)?;
    let path = Path::new(path);
    if disk.machine().is_some() || !path.is_absolute() {
        return Err(FileError::Failed);
    }
    disk.inspect(path)?;
    if show(path) {
        Ok(())
    } else {
        Err(FileError::Failed)
    }
}

#[cfg(target_os = "macos")]
fn show(path: &Path) -> bool {
    std::process::Command::new("/usr/bin/open")
        .arg("-R")
        .arg(path)
        .status()
        .is_ok_and(|status| status.success())
}

/// Asks the file manager to select the item. One that cannot do that opens the item's folder.
#[cfg(target_os = "linux")]
fn show(path: &Path) -> bool {
    use gio::{AppInfo, AppLaunchContext, BusType, Cancellable, DBusCallFlags, glib, prelude::*};

    const NAME: &str = "org.freedesktop.FileManager1";
    const LIMIT_MS: i32 = 10_000;

    let uri = |path: &Path| glib::filename_to_uri(path, None);
    let selected = uri(path).is_ok_and(|item| {
        gio::bus_get_sync(BusType::Session, Cancellable::NONE)
            .and_then(|bus| {
                bus.call_sync(
                    Some(NAME),
                    "/org/freedesktop/FileManager1",
                    NAME,
                    "ShowItems",
                    Some(&(vec![item.as_str()], "").to_variant()),
                    None,
                    DBusCallFlags::NONE,
                    LIMIT_MS,
                    Cancellable::NONE,
                )
            })
            .is_ok()
    });
    selected
        || uri(path.parent().unwrap_or(path)).is_ok_and(|folder| {
            let context = AppLaunchContext::new();
            for (name, value) in crate::clients::program::changes() {
                match value {
                    Some(value) => context.setenv(name, value),
                    None => context.unsetenv(name),
                }
            }
            AppInfo::launch_default_for_uri(&folder, Some(&context)).is_ok()
        })
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
fn show(_: &Path) -> bool {
    false
}
