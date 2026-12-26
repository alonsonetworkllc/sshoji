use std::path::Path;

use super::super::{
    probe,
    types::{Kind, Status},
};
use super::inventory::display;
use crate::domains::hosts::selection::literal_path;

/// Checks that a chosen file is a key ssh would use and returns the path to declare for it.
pub fn execute(home: &Path, path: &Path) -> Result<String, &'static str> {
    let label = display(home, path)
        .filter(|label| !label.contains(char::is_control))
        .filter(|label| literal_path(home, label).is_some())
        .ok_or("path")?;
    let key = probe::inspect(path, label);
    match (key.kind, key.status) {
        (Kind::Private | Kind::Public, Status::Available | Status::Locked) => Ok(key.path),
        (_, Status::Unsafe) => Err("unsafe"),
        (_, Status::Missing | Status::Unreadable) => Err("unreadable"),
        _ => Err("notKey"),
    }
}

#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use std::{fs, os::unix::fs::PermissionsExt};

    #[test]
    fn accepts_only_a_key_ssh_would_use_and_keeps_it_in_its_folder() {
        let dir = tempfile::tempdir().unwrap();
        let home = dir.path().canonicalize().unwrap();
        let folder = home.join("app/.devops");
        fs::create_dir_all(&folder).unwrap();
        let write = |name: &str, text: &str, mode| {
            let path = folder.join(name);
            fs::write(&path, text).unwrap();
            fs::set_permissions(&path, fs::Permissions::from_mode(mode)).unwrap();
            path
        };
        let key = ssh_key::PrivateKey::random(
            &mut ssh_key::rand_core::OsRng,
            ssh_key::Algorithm::Ed25519,
        )
        .unwrap();
        let private = key.to_openssh(ssh_key::LineEnding::LF).unwrap();

        let good = write("deploy key", &private, 0o600);
        assert_eq!(execute(&home, &good).unwrap(), "~/app/.devops/deploy key");
        assert_eq!(
            execute(&home, &write("open", &private, 0o644)),
            Err("unsafe")
        );
        assert_eq!(
            execute(&home, &write("notes", "hello", 0o600)),
            Err("notKey")
        );
        assert_eq!(execute(&home, &folder.join("gone")), Err("unreadable"));
        assert_eq!(execute(&home, &write("%h", &private, 0o600)), Err("path"));
    }
}
