use super::*;
use crate::domains::keys::use_cases::generate;
use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};

fn fixture() -> (tempfile::TempDir, PathBuf) {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path().canonicalize().unwrap();
    fs::set_permissions(&home, fs::Permissions::from_mode(0o700)).unwrap();
    generate::execute(&home, "work", "", "", true, "ed25519", "openssh").unwrap();
    (temp, home)
}

fn listed(review: &Review) -> Listed {
    let name = review.path.file_name().unwrap().to_str().unwrap();
    Listed {
        path: format!("~/.ssh/{name}"),
        fingerprint: review.fingerprint.clone(),
    }
}

fn preview(home: &Path, label: &str) -> Result<Review, &'static str> {
    Review::prepare(home, label, &read::execute(home).revision)
}

#[test]
fn approval_applies_only_to_the_single_reviewed_file() {
    let (_temp, home) = fixture();
    let review = preview(&home, "~/.ssh/work").unwrap();
    let key = home.join(".ssh/work");
    let public = key.with_extension("pub");
    assert_eq!(review.path, key);
    review.verify(&home).unwrap();
    fs::rename(&key, home.join("original")).unwrap();
    fs::copy(home.join("original"), &key).unwrap();
    assert_eq!(review.verify(&home), Err("changed"));
    let public_review = preview(&home, "~/.ssh/work.pub").unwrap();
    fs::write(&public, "not a key").unwrap();
    assert!(public_review.verify(&home).is_err());
    assert!(key.exists());
}

#[test]
fn checks_assignments_before_preview_and_again_at_confirmation() {
    let (_temp, home) = fixture();
    let review = preview(&home, "~/.ssh/work").unwrap();
    let config = home.join(".ssh/config");
    fs::write(
        &config,
        "Host *\n    IdentityFile ~/.ssh/work\nHost app\n    User me\n",
    )
    .unwrap();
    assert_eq!(review.verify(&home), Err("changed"));
    assert_eq!(preview(&home, "~/.ssh/work").err(), Some("assigned"));
    fs::write(&config, "Host app\n    User me\n").unwrap();
    fs::rename(home.join(".ssh/work"), home.join(".ssh/id_ed25519")).unwrap();
    assert_eq!(preview(&home, "~/.ssh/id_ed25519").err(), Some("assigned"));
}

/// GLib reads the home folder once per process, so another run of this test moves the key.
#[cfg(target_os = "linux")]
#[test]
fn moves_the_key_to_the_trash_of_its_owner() {
    const HOME: &str = "SSHOJI_TEST_TRASH_HOME";

    if let Some(home) = std::env::var_os(HOME) {
        let home = PathBuf::from(home);
        let review = preview(&home, "~/.ssh/work").unwrap();
        let reviews = Reviews::default();
        let token = reviews
            .preview(&home, &[listed(&review)], &review.revision)
            .unwrap();
        let mut moved = Vec::new();
        let result = reviews.execute(&home, &token, |path| moved.push(path.to_owned()));
        if home.join(".local").is_file() {
            assert_eq!((result, moved), (Err("failed"), vec![]));
        } else {
            assert_eq!((result, moved), (Ok(()), vec![home.join(".ssh/work")]));
        }
        return;
    }

    let run = |home: &Path| {
        let output = std::process::Command::new(std::env::current_exe().unwrap())
            .args([
                "--exact",
                "domains::keys::use_cases::trash::tests::moves_the_key_to_the_trash_of_its_owner",
            ])
            .envs([(HOME, home), ("HOME", home)])
            .env_remove("XDG_DATA_HOME")
            .output()
            .unwrap();
        assert!(output.status.success(), "{output:?}");
        assert!(String::from_utf8_lossy(&output.stdout).contains("1 passed"));
    };

    let (_temp, home) = fixture();
    let key = fs::read(home.join(".ssh/work")).unwrap();
    run(&home);
    assert!(!home.join(".ssh/work").exists() && home.join(".ssh/work.pub").exists());
    let trash = home.join(".local/share/Trash");
    assert_eq!(fs::read(trash.join("files/work")).unwrap(), key);
    let info = fs::read_to_string(trash.join("info/work.trashinfo")).unwrap();
    assert!(info.contains(&format!("Path={}/.ssh/work\n", home.display())));

    let (_temp, home) = fixture();
    fs::write(home.join(".local"), "").unwrap();
    run(&home);
    assert!(home.join(".ssh/work").exists());
}

#[cfg(target_os = "macos")]
#[test]
fn reference_must_still_point_to_the_reviewed_name_and_inode() {
    use objc2_foundation::NSURL;

    let (_temp, home) = fixture();
    let review = preview(&home, "~/.ssh/work").unwrap();
    let url = NSURL::from_file_path(&review.path)
        .unwrap()
        .fileReferenceURL()
        .unwrap();
    review.check_reference(&url).unwrap();
    fs::rename(&review.path, home.join("elsewhere")).unwrap();
    fs::copy(home.join("elsewhere"), &review.path).unwrap();
    assert_eq!(review.check_reference(&url), Err("changed"));
    let replacement = NSURL::from_file_path(&review.path)
        .unwrap()
        .fileReferenceURL()
        .unwrap();
    assert_eq!(review.check_reference(&replacement), Err("changed"));
}

#[test]
fn unverifiable_aliases_block_trash_without_following_symlinks() {
    let (_temp, home) = fixture();
    symlink(home.join(".ssh/work"), home.join("alias")).unwrap();
    fs::write(
        home.join(".ssh/config"),
        "Host app\n    IdentityFile ~/alias\n",
    )
    .unwrap();
    assert_eq!(preview(&home, "~/.ssh/work").err(), Some("incomplete"));
}

#[test]
fn approval_rejects_stale_metadata_and_cannot_be_replayed() {
    let (_temp, home) = fixture();
    let label = "~/.ssh/work";
    let review = preview(&home, label).unwrap();
    let reviews = Reviews::default();
    let stale = Listed {
        path: label.into(),
        fingerprint: Some("stale".into()),
    };
    assert_eq!(
        reviews.preview(&home, &[stale], &review.revision),
        Err("changed")
    );
    let token = reviews
        .preview(&home, &[listed(&review)], &review.revision)
        .unwrap();
    fs::write(
        home.join(".ssh/config"),
        "Host new\n    IdentityFile ~/.ssh/work\n",
    )
    .unwrap();
    let never = |_: &Path| panic!("moved a key");
    assert_eq!(reviews.execute(&home, &token, never), Err("changed"));
    fs::remove_file(home.join(".ssh/config")).unwrap();
    assert_eq!(reviews.execute(&home, &token, never), Err("changed"));
    assert!(review.path.exists());
}

#[test]
fn one_changed_key_keeps_every_reviewed_key_in_place() {
    let (_temp, home) = fixture();
    let keys = ["~/.ssh/work", "~/.ssh/work.pub"].map(|path| preview(&home, path).unwrap());
    let reviews = Reviews::default();
    let token = reviews
        .preview(&home, &keys.each_ref().map(listed), &keys[0].revision)
        .unwrap();
    fs::write(&keys[1].path, "not a key").unwrap();
    let never = |_: &Path| panic!("moved a key");
    assert!(reviews.execute(&home, &token, never).is_err());
    assert!(keys.iter().all(|key| key.path.exists()));
}

#[test]
fn external_paths_symlinks_hardlinks_and_ssh_control_files_are_not_keys_to_trash() {
    let (_temp, home) = fixture();
    let key = home.join(".ssh/work");
    fs::copy(&key, home.join("external")).unwrap();
    for label in [
        "~/external",
        "~/.ssh/../external",
        "~/.ssh/config",
        "~/.ssh/authorized_keys",
    ] {
        assert!(preview(&home, label).is_err());
    }
    symlink(&key, home.join(".ssh/symlink")).unwrap();
    assert!(preview(&home, "~/.ssh/symlink").is_err());
    fs::remove_file(home.join(".ssh/symlink")).unwrap();
    fs::hard_link(&key, home.join(".ssh/link")).unwrap();
    assert!(preview(&home, "~/.ssh/work").is_err());
    assert!(key.exists());
}
