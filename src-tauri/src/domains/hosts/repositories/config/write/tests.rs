use std::fs::{self, Permissions};
use std::os::unix::fs::{MetadataExt, PermissionsExt, symlink};
use std::path::Path;

use tempfile::{TempDir, tempdir};

use super::{EditError, Source, check};

const ORIGINAL: &str = "# original\r\nHost old\r\n";
const CHANGED: &str = "# original\r\nHost new\r\n";

fn replace(
    home: &Path,
    source: &Source,
    alias: &str,
    text: &str,
) -> Result<Option<String>, EditError> {
    super::replace(home, source, alias, Some(text), |_| Ok(()))
}

fn missing() -> Source {
    Source {
        path: "config".into(),
        id: None,
        text: String::new(),
    }
}

fn private_home() -> TempDir {
    let home = tempdir().unwrap();
    fs::set_permissions(home.path(), Permissions::from_mode(0o700)).unwrap();
    home
}

fn fixture(relative: &str) -> (TempDir, Source) {
    let home = private_home();
    let root = home.path().join(".ssh");
    let path = root.join(relative);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::set_permissions(root, Permissions::from_mode(0o700)).unwrap();
    fs::set_permissions(path.parent().unwrap(), Permissions::from_mode(0o700)).unwrap();
    fs::write(&path, ORIGINAL).unwrap();
    fs::set_permissions(&path, Permissions::from_mode(0o644)).unwrap();
    let metadata = fs::metadata(path).unwrap();
    let source = Source {
        path: relative.into(),
        id: Some((metadata.dev(), metadata.ino())),
        text: ORIGINAL.into(),
    };
    (home, source)
}

fn mode(path: &Path) -> u32 {
    fs::metadata(path).unwrap().mode() & 0o777
}

#[test]
fn second_collision_rolls_back_only_the_new_output() {
    let temp = private_home();
    let home = temp.path().canonicalize().unwrap();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    fs::set_permissions(&root, Permissions::from_mode(0o700)).unwrap();
    fs::write(root.join("fixture.pub"), "original").unwrap();
    let outputs = [("fixture", "private"), ("fixture.pub", "public")];
    let result = super::private::create(
        || super::super::Directory::open(&home).map_err(|_| EditError::Unsafe),
        outputs,
    );
    assert!(result.is_err());
    assert!(!root.join("fixture").exists());
    assert_eq!(
        fs::read_to_string(root.join("fixture.pub")).unwrap(),
        "original"
    );
}

#[test]
fn preview_creates_nothing_and_first_save_is_private_and_exclusive() {
    let home = private_home();
    let root = home.path().join(".ssh");
    let source = missing();
    check(home.path(), &source).unwrap();
    assert_eq!(fs::read_dir(home.path()).unwrap().count(), 0);
    assert_eq!(replace(home.path(), &source, "fixture", CHANGED), Ok(None));
    assert_eq!(mode(&root), 0o700);
    assert_eq!(mode(&root.join("config")), 0o600);
    assert_eq!(
        replace(home.path(), &source, "fixture", ORIGINAL),
        Err(EditError::Stale)
    );
    assert_eq!(fs::read_to_string(root.join("config")).unwrap(), CHANGED);
    assert!(!home.path().join(".sshoji").exists());
}

#[test]
fn numbers_backups_within_a_safe_folder_for_each_host() {
    for (alias, folder) in [
        ("dev.alonso.network", "dev.alonso.network"),
        ("*", "all-hosts"),
        ("*.corp", "_.corp"),
        ("..", "_."),
        ("../../escape", "_._.._escape"),
    ] {
        let (home, mut source) = fixture("config");
        for number in 1..=2 {
            let label = replace(home.path(), &source, alias, CHANGED)
                .unwrap()
                .unwrap();
            assert_eq!(label, format!("~/.sshoji/backups/{folder}/{number}.conf"));
            let copy = home.path().join(label.strip_prefix("~/").unwrap());
            assert_eq!(fs::read_to_string(copy).unwrap(), source.text);
            let meta = fs::metadata(home.path().join(".ssh/config")).unwrap();
            source.id = Some((meta.dev(), meta.ino()));
            source.text = CHANGED.to_owned();
        }
    }
}

#[test]
fn replaces_the_selected_include_and_keeps_a_private_copy_outside_ssh() {
    let (home, source) = fixture("parts/host.conf");
    let root = home.path().join(".ssh");
    let target = root.join(&source.path);
    fs::write(root.join("config"), "Include parts/*").unwrap();
    let old = fs::File::open(&target).unwrap();
    check(home.path(), &source).unwrap();
    assert!(!home.path().join(".sshoji").exists());
    let label = replace(home.path(), &source, "fixture", CHANGED)
        .unwrap()
        .unwrap();
    let backup = home.path().join(label.strip_prefix("~/").unwrap());
    assert_eq!(label, "~/.sshoji/backups/fixture/1.conf");
    assert_eq!(mode(backup.parent().unwrap()), 0o700);
    assert_eq!(mode(&backup), 0o600);
    assert_eq!(fs::read_to_string(backup).unwrap(), ORIGINAL);
    assert_eq!(fs::read_to_string(&target).unwrap(), CHANGED);
    assert_eq!(mode(&target), 0o600);
    assert_ne!(
        old.metadata().unwrap().ino(),
        fs::metadata(&target).unwrap().ino()
    );
    assert_eq!(fs::read_dir(root.join("parts")).unwrap().count(), 1);
    assert_eq!(
        fs::read_to_string(root.join("config")).unwrap(),
        "Include parts/*"
    );
}

#[test]
fn refuses_changed_bytes_a_new_inode_with_identical_bytes_and_a_deleted_file() {
    let (home, source) = fixture("config");
    let path = home.path().join(".ssh/config");
    fs::write(&path, CHANGED).unwrap();
    assert_eq!(
        replace(home.path(), &source, "fixture", "other"),
        Err(EditError::Stale)
    );
    assert_eq!(fs::read_to_string(&path).unwrap(), CHANGED);
    let external = home.path().join("external");
    fs::write(&external, ORIGINAL).unwrap();
    fs::rename(external, &path).unwrap();
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Stale)
    );
    assert_eq!(fs::read_to_string(&path).unwrap(), ORIGINAL);
    fs::remove_file(&path).unwrap();
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Stale)
    );
    assert!(!path.exists());
}

#[test]
fn first_save_cannot_follow_a_link_or_create_an_arbitrary_include() {
    let home = private_home();
    let outside = tempdir().unwrap();
    let mut source = missing();
    source.path = "other".into();
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Unsafe)
    );
    assert!(!home.path().join(".ssh").exists());
    symlink(outside.path(), home.path().join(".ssh")).unwrap();
    assert_eq!(
        replace(home.path(), &missing(), "fixture", CHANGED),
        Err(EditError::Unsafe)
    );
    assert_eq!(fs::read_dir(outside.path()).unwrap().count(), 0);
}

#[test]
fn refuses_escapes_links_and_substituted_directories() {
    let (home, mut source) = fixture("parts/host");
    let root = home.path().join(".ssh");
    let outside = home.path().join("outside");
    fs::rename(root.join("parts"), &outside).unwrap();
    symlink(&outside, root.join("parts")).unwrap();
    symlink(outside.join("host"), root.join("linked")).unwrap();
    for path in ["parts/host", "../outside/host", "missing/../host", "linked"] {
        source.path = path.into();
        assert_eq!(
            replace(home.path(), &source, "fixture", CHANGED),
            Err(EditError::Unsafe)
        );
    }
    source.path = outside.join("host");
    assert_eq!(check(home.path(), &source), Err(EditError::Unsafe));
    fs::hard_link(outside.join("host"), root.join("config")).unwrap();
    source.path = "config".into();
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Unsafe)
    );
    assert_eq!(fs::read_to_string(outside.join("host")).unwrap(), ORIGINAL);
}

#[test]
fn refuses_an_unsafe_ancestor_or_target_without_relaxing_permissions() {
    let (home, source) = fixture("parts/host");
    let root = home.path().join(".ssh");
    let path = root.join(&source.path);
    for (item, unsafe_mode) in [
        (home.path(), 0o770),
        (root.as_path(), 0o707),
        (path.parent().unwrap(), 0o775),
        (path.as_path(), 0o620),
        (path.as_path(), 0o400),
    ] {
        let original = mode(item);
        fs::set_permissions(item, Permissions::from_mode(unsafe_mode)).unwrap();
        assert_eq!(
            replace(home.path(), &source, "fixture", CHANGED),
            Err(EditError::Unsafe)
        );
        assert_eq!(mode(item), unsafe_mode);
        fs::set_permissions(item, Permissions::from_mode(original)).unwrap();
    }
    assert_eq!(fs::read_to_string(path).unwrap(), ORIGINAL);
}

#[test]
fn refuses_a_linked_backup_directory_and_leaves_no_staging_file() {
    let (home, source) = fixture("config");
    let root = home.path().join(".ssh");
    let app = home.path().join(".sshoji");
    fs::create_dir(&app).unwrap();
    fs::set_permissions(&app, Permissions::from_mode(0o700)).unwrap();
    symlink(&root, app.join("backups")).unwrap();
    assert_eq!(check(home.path(), &source), Err(EditError::Unsafe));
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Unsafe)
    );
    assert_eq!(fs::read_to_string(root.join("config")).unwrap(), ORIGINAL);
    assert_eq!(fs::read_dir(root).unwrap().count(), 1);
}

#[cfg(target_os = "macos")]
#[test]
fn accepts_the_home_delete_denial_but_refuses_extended_grants() {
    let (home, source) = fixture("config");
    let chmod = |action: &str, rule: &str, path: &Path| {
        let status = std::process::Command::new("/bin/chmod")
            .args([action, rule])
            .arg(path)
            .status()
            .unwrap();
        assert!(status.success());
    };
    let deny = "everyone deny delete";
    chmod("+a", deny, home.path());
    let result = check(home.path(), &source);
    chmod("-a", deny, home.path());
    result.unwrap();
    chmod("+a", "everyone allow list", &home.path().join(".ssh"));
    assert_eq!(
        replace(home.path(), &source, "fixture", CHANGED),
        Err(EditError::Unsafe)
    );
}

#[test]
fn a_refused_record_or_a_change_during_it_keeps_the_file_and_no_copy() {
    let (home, source) = fixture("config");
    let config = home.path().join(".ssh/config");
    let copies = home.path().join(".sshoji/backups/fixture");
    for text in [Some(CHANGED), None] {
        let refused = super::replace(home.path(), &source, "fixture", text, |label| {
            assert_eq!(label, Some("~/.sshoji/backups/fixture/1.conf"));
            Err(EditError::WorkspaceUnavailable)
        });
        assert_eq!(refused, Err(EditError::WorkspaceUnavailable));
        assert_eq!(fs::read_to_string(&config).unwrap(), ORIGINAL);

        let changed = super::replace(home.path(), &source, "fixture", text, |_| {
            fs::write(&config, CHANGED).unwrap();
            Ok(())
        });
        assert_eq!(changed, Err(EditError::Stale));
        assert_eq!(fs::read_to_string(&config).unwrap(), CHANGED);
        assert_eq!(fs::read_dir(&copies).unwrap().count(), 0);
        assert_eq!(fs::read_dir(home.path().join(".ssh")).unwrap().count(), 1);
        fs::write(&config, ORIGINAL).unwrap();
    }
}
