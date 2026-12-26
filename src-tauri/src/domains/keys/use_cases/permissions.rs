use std::path::Path;

/// Repair only the already-discovered private file, using its opened descriptor.
#[cfg(any(target_os = "macos", all(test, target_os = "linux")))]
pub fn execute(path: &Path) -> Result<(), &'static str> {
    use crate::domains::keys::{
        probe,
        types::{Kind, Status},
    };
    use std::os::unix::fs::MetadataExt;

    let (file, bytes) = probe::load(path).map_err(|_| "unsafe")?;
    let mut entry = probe::empty(String::new());
    let text = std::str::from_utf8(&bytes).map_err(|_| "unsafe")?;
    probe::classify(text.trim(), &mut entry);
    let metadata = file.metadata().map_err(|_| "unsafe")?;
    if entry.kind != Kind::Private
        || !matches!(entry.status, Status::Available | Status::Locked)
        || !metadata.is_file()
        || metadata.nlink() != 1
        || metadata.uid() != rustix::process::geteuid().as_raw()
        || metadata.mode() & 0o077 == 0
    {
        return Err("unsafe");
    }
    #[cfg(target_os = "macos")]
    if !crate::domains::hosts::no_grants(&file) {
        return Err("unsafe");
    }
    rustix::fs::fchmod(&file, rustix::fs::Mode::from_raw_mode(0o600)).map_err(|_| "failed")?;
    Ok(())
}

#[cfg(not(any(target_os = "macos", all(test, target_os = "linux"))))]
pub fn execute(_: &Path) -> Result<(), &'static str> {
    Err("unavailable")
}

#[cfg(all(test, any(target_os = "macos", target_os = "linux")))]
mod tests {
    use super::execute;
    use crate::domains::keys::use_cases::generate;
    use std::{
        fs,
        os::unix::fs::{PermissionsExt, symlink},
    };

    #[cfg(target_os = "macos")]
    #[test]
    fn refuses_acl_grants_before_changing_mode_and_inventory_marks_them_unsafe() {
        use crate::domains::keys::use_cases::inventory;
        use crate::domains::{hosts::use_cases::read, keys::types::Status};
        use std::process::Command;

        let temp = tempfile::tempdir().unwrap();
        let home = temp.path().canonicalize().unwrap();
        fs::set_permissions(&home, fs::Permissions::from_mode(0o700)).unwrap();
        generate::execute(&home, "id", "", "", true, "ed25519", "openssh").unwrap();
        let key = home.join(".ssh/id");
        let chmod = |action: &str, rule: &str| {
            assert!(
                Command::new("/bin/chmod")
                    .args([action, rule])
                    .arg(&key)
                    .status()
                    .unwrap()
                    .success()
            );
        };
        chmod("+a", "everyone allow read");
        let report = read::execute(&home);
        let inventory = inventory::execute(&home, &report, &[], &[]);
        let entry = inventory
            .keys
            .iter()
            .find(|entry| entry.path == "~/.ssh/id")
            .unwrap();
        assert_eq!(entry.status, Status::Unsafe);

        fs::set_permissions(&key, fs::Permissions::from_mode(0o644)).unwrap();
        assert_eq!(execute(&key), Err("unsafe"));
        assert_eq!(key.metadata().unwrap().permissions().mode() & 0o777, 0o644);
        chmod("-a", "everyone allow read");
        chmod("+a", "everyone deny delete");
        execute(&key).unwrap();
        assert_eq!(key.metadata().unwrap().permissions().mode() & 0o777, 0o600);
        assert_eq!(
            crate::domains::keys::probe::inspect(&key, String::new()).status,
            Status::Available
        );
    }

    #[test]
    fn repairs_only_unsafe_single_link_private_keys() {
        let temp = tempfile::tempdir().unwrap();
        let home = temp.path().canonicalize().unwrap();
        fs::set_permissions(&home, fs::Permissions::from_mode(0o700)).unwrap();
        generate::execute(&home, "id", "", "", true, "ed25519", "openssh").unwrap();
        let key = home.join(".ssh/id");
        fs::set_permissions(&key, fs::Permissions::from_mode(0o644)).unwrap();
        let linked = home.join("link");
        fs::hard_link(&key, &linked).unwrap();
        assert!(execute(&key).is_err());
        assert_eq!(key.metadata().unwrap().permissions().mode() & 0o777, 0o644);
        fs::remove_file(&linked).unwrap();
        symlink(&key, &linked).unwrap();
        assert!(execute(&linked).is_err());
        execute(&key).unwrap();
        assert_eq!(key.metadata().unwrap().permissions().mode() & 0o777, 0o600);
        assert!(execute(&key).is_err());
        let public = home.join(".ssh/id.pub");
        fs::set_permissions(&public, fs::Permissions::from_mode(0o644)).unwrap();
        assert!(execute(&public).is_err());
    }
}
