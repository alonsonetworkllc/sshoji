use std::path::Path;

/// Moves an item to the system's Trash, where the user can restore it. A link is moved itself.
#[cfg(target_os = "macos")]
pub fn put(path: &Path) -> Result<(), &'static str> {
    put_url(&*objc2_foundation::NSURL::from_file_path(path).ok_or("failed")?)
}

#[cfg(target_os = "macos")]
pub fn put_url(url: &objc2_foundation::NSURL) -> Result<(), &'static str> {
    objc2_foundation::NSFileManager::defaultManager()
        .trashItemAtURL_resultingItemURL_error(url, None)
        .map_err(|_| "failed")
}

#[cfg(target_os = "linux")]
pub fn put(path: &Path) -> Result<(), &'static str> {
    use gio::prelude::FileExt;

    gio::File::for_path(path)
        .trash(gio::Cancellable::NONE)
        .map_err(|_| "failed")
}

#[cfg(not(any(target_os = "macos", target_os = "linux")))]
pub fn put(_: &Path) -> Result<(), &'static str> {
    Err("unavailable")
}

#[cfg(all(test, target_os = "linux"))]
mod linux_tests {
    use super::*;
    use std::{fs, os::unix::fs::symlink, path::PathBuf, process::Command};

    /// GLib reads the home folder once per process, so another run of this test moves the items.
    #[test]
    fn moves_items_and_links_to_the_trash_of_the_desktop() {
        const HOME: &str = "SSHOJI_TEST_TRASH_ITEMS";

        if let Some(home) = std::env::var_os(HOME).map(PathBuf::from) {
            for name in ["link", "broken", "folder"] {
                put(&home.join(name)).unwrap();
            }
            assert_eq!(put(&home.join("missing")), Err("failed"));
            return;
        }

        let temp = tempfile::tempdir().unwrap();
        let home = temp.path().canonicalize().unwrap();
        fs::create_dir(home.join("folder")).unwrap();
        fs::write(home.join("folder/inner"), "text").unwrap();
        fs::write(home.join("target"), "").unwrap();
        symlink("target", home.join("link")).unwrap();
        symlink("nowhere", home.join("broken")).unwrap();
        let output = Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "clients::trash::linux_tests::moves_items_and_links_to_the_trash_of_the_desktop",
            ])
            .envs([(HOME, &home), ("HOME", &home)])
            .env_remove("XDG_DATA_HOME")
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");

        let trash = home.join(".local/share/Trash");
        assert!(trash.join("files/link").is_symlink() && home.join("target").exists());
        assert!(trash.join("files/broken").is_symlink());
        assert_eq!(fs::read(trash.join("files/folder/inner")).unwrap(), b"text");
        for name in ["link", "broken", "folder"] {
            assert!(!home.join(name).is_symlink() && !home.join(name).exists());
            assert!(trash.join(format!("info/{name}.trashinfo")).exists());
        }
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;
    use std::{fs, os::unix::fs::symlink, process::Command};

    /// A disk image has a Trash of its own, so the user's stays as it is.
    struct Volume(tempfile::TempDir);

    impl Volume {
        fn new() -> Self {
            let folder = tempfile::tempdir().unwrap();
            let (image, mount) = (folder.path().join("image.dmg"), folder.path().join("mount"));
            run(Command::new("hdiutil")
                .args([
                    "create",
                    "-size",
                    "10m",
                    "-fs",
                    "APFS",
                    "-volname",
                    "sshoji-test",
                ])
                .arg(&image));
            run(Command::new("hdiutil")
                .args(["attach", "-nobrowse", "-owners", "on", "-mountpoint"])
                .args([&mount, &image]));
            Self(folder)
        }

        fn root(&self) -> std::path::PathBuf {
            self.0.path().join("mount").canonicalize().unwrap()
        }
    }

    impl Drop for Volume {
        fn drop(&mut self) {
            let _ = Command::new("hdiutil")
                .args(["detach", "-force"])
                .arg(self.0.path().join("mount"))
                .output();
        }
    }

    fn run(command: &mut Command) {
        let output = command.output().unwrap();
        assert!(output.status.success(), "{output:?}");
    }

    #[test]
    #[ignore = "mounts a disk image"]
    fn moves_items_and_links_to_the_trash_of_their_volume() {
        let volume = Volume::new();
        let root = volume.root();
        fs::create_dir(root.join("folder")).unwrap();
        fs::write(root.join("folder/inner"), "text").unwrap();
        symlink("folder", root.join("link")).unwrap();
        symlink("nowhere", root.join("broken")).unwrap();

        let trash = root.join(".Trashes").join(uid(&root));
        put(&root.join("link")).unwrap();
        assert!(root.join("folder/inner").exists());
        assert!(trash.join("link").is_symlink());
        put(&root.join("broken")).unwrap();
        assert!(trash.join("broken").is_symlink());
        put(&root.join("folder")).unwrap();
        assert!(!root.join("folder").exists());
        assert_eq!(fs::read(trash.join("folder/inner")).unwrap(), b"text");
        assert_eq!(put(&root.join("missing")), Err("failed"));
    }

    fn uid(path: &Path) -> String {
        use std::os::unix::fs::MetadataExt;
        fs::metadata(path.join("folder")).unwrap().uid().to_string()
    }
}
