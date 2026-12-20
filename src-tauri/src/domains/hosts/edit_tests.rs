#![cfg(any(target_os = "macos", target_os = "linux"))]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;

use tempfile::tempdir;

use super::types::{EditError, EditReason, EditorSession, HostDraft, Status};
use super::use_cases::{preview, read, save};
use preview::Reviews;

fn session(home: &Path, target: Option<&str>) -> EditorSession {
    EditorSession {
        revision: read::execute(home).revision,
        target: target.map(String::from),
        draft: HostDraft {
            alias: "office".into(),
            destination: "work.example.org".into(),
            user: "alice".into(),
            port: "2201".into(),
            identities: vec!["~/Work Keys/office.pem".into(), "~/.ssh/second".into()],
        },
    }
}

#[test]
fn first_save_requires_a_matching_preview_and_creates_a_private_config() {
    let home = tempdir().unwrap();
    let home = home.path();
    let reviews = Reviews::default();
    let config = home.join(".ssh/config");
    let preview = preview::execute(home, &reviews, session(home, None)).unwrap();
    assert!(!home.join(".ssh").exists());
    assert_eq!(preview.line, 1);
    assert!(matches!(
        save::execute(home, &reviews, "unreviewed"),
        Err(EditError::Stale)
    ));
    assert!(!config.exists());
    let saved = save::execute(home, &reviews, &preview.id).unwrap();
    assert!(saved.backup.is_none());
    assert_eq!(saved.report.status, Status::Ready);
    assert_eq!(
        saved.report.blocks[0].settings[3].value,
        "~/Work Keys/office.pem"
    );
    assert_eq!(
        fs::metadata(&config).unwrap().permissions().mode() & 0o777,
        0o600
    );
    assert!(matches!(
        save::execute(home, &reviews, &preview.id),
        Err(EditError::Stale)
    ));
}

#[test]
fn only_patches_the_selected_include_and_never_serializes_unrelated_bytes() {
    let home = tempdir().unwrap();
    let home = home.path();
    let reviews = Reviews::default();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    let main = "User default\nInclude *.conf\nHost other\n";
    let before = "Host old\r\n  HostName old.test\r\n  User before\r\n  Port 22 # keep\r\n  ProxyCommand never-print\r\nHost *\r\n  Port 23\r\n";
    fs::write(root.join("config"), main).unwrap();
    fs::write(root.join("work.conf"), before).unwrap();
    let preview = preview::execute(home, &reviews, session(home, Some("old"))).unwrap();
    assert_eq!(preview.file, "~/.ssh/work.conf");
    assert!(
        preview
            .earlier
            .iter()
            .any(|rule| rule.contains("~/.ssh/config:1"))
    );
    assert_eq!(fs::read_to_string(root.join("work.conf")).unwrap(), before);
    let json = serde_json::to_string(&preview).unwrap();
    assert!(!json.contains("never-print") && !json.contains("# keep"));
    let saved = save::execute(home, &reviews, &preview.id).unwrap();
    let backup = home.join(saved.backup.as_ref().unwrap().strip_prefix("~/").unwrap());
    assert_eq!(fs::read_to_string(backup).unwrap(), before);
    assert_eq!(fs::read_to_string(root.join("config")).unwrap(), main);
    let text = fs::read_to_string(root.join("work.conf")).unwrap();
    assert!(text.starts_with(
        "Host office\r\n  HostName work.example.org\r\n  User alice\r\n  Port 2201 # keep\r\n"
    ));
    assert!(text.ends_with("  ProxyCommand never-print\r\nHost *\r\n  Port 23\r\n"));
    assert!(
        !serde_json::to_string(&saved)
            .unwrap()
            .contains("never-print")
    );
    assert_eq!(saved.report.blocks[1].aliases, ["office"]);
    assert_eq!(saved.report.blocks[1].settings.len(), 5);
}

#[test]
fn external_changes_and_superseded_previews_require_another_review() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    let reviews = Reviews::default();
    let stale = session(home, None);
    fs::create_dir(&root).unwrap();
    fs::write(root.join("config"), "Include *.conf\nHost primary\n").unwrap();
    assert!(matches!(
        preview::execute(home, &reviews, stale),
        Err(EditError::Stale)
    ));
    let a = preview::execute(home, &reviews, session(home, None)).unwrap();
    let b = preview::execute(home, &reviews, session(home, None)).unwrap();
    assert!(matches!(
        save::execute(home, &reviews, &a.id),
        Err(EditError::Stale)
    ));
    fs::write(root.join("external.conf"), "Host office\n").unwrap();
    assert!(matches!(
        save::execute(home, &reviews, &b.id),
        Err(EditError::Stale)
    ));
    assert_eq!(
        fs::read_to_string(root.join("config")).unwrap(),
        "Include *.conf\nHost primary\n"
    );
    assert!(matches!(
        preview::execute(home, &reviews, session(home, None)),
        Err(EditError::Collision)
    ));
}

#[test]
fn refuses_a_save_when_another_include_loses_protection() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    let main = "Include other.conf\nHost old\n";
    fs::write(root.join("config"), main).unwrap();
    let other = root.join("other.conf");
    fs::write(&other, "Host another\n").unwrap();
    let reviews = Reviews::default();
    let preview = preview::execute(home, &reviews, session(home, Some("old"))).unwrap();
    fs::set_permissions(other, fs::Permissions::from_mode(0o666)).unwrap();
    assert!(matches!(
        save::execute(home, &reviews, &preview.id),
        Err(EditError::Stale)
    ));
    assert_eq!(fs::read_to_string(root.join("config")).unwrap(), main);
}

#[test]
fn refuses_changes_the_reader_cannot_reopen() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    let config = root.join("config");
    let before = format!("Host old\nHostName a #{}\n", "x".repeat(8179));
    fs::write(&config, &before).unwrap();
    let reviews = Reviews::default();
    assert!(matches!(
        preview::execute(home, &reviews, session(home, Some("old"))),
        Err(EditError::Limit)
    ));
    assert_eq!(fs::read_to_string(&config).unwrap(), before);
    let mut invalid = session(home, None);
    invalid.draft.identities = vec!["-----BEGIN PRIVATE KEY-----".into()];
    assert!(matches!(
        preview::execute(home, &reviews, invalid),
        Err(EditError::InvalidIdentity)
    ));
    fs::write(&config, "#".repeat(super::repositories::config::BYTE_LIMIT)).unwrap();
    assert!(matches!(
        preview::execute(home, &reviews, session(home, None)),
        Err(EditError::Limit)
    ));
}

#[test]
fn never_authorizes_ambiguous_targets_or_partial_reads() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    let config = root.join("config");
    fs::write(
        &config,
        "Host a b\nHost test\nHost TEST\nHost *\nHost direct\nInclude nested\n",
    )
    .unwrap();
    fs::write(root.join("nested"), "Host indirect\n").unwrap();
    let report = read::execute(home);
    assert_eq!(report.blocks[4].read_only, Some(EditReason::Ambiguous));
    for target in ["a", "test", "*", "direct", "indirect"] {
        let result = preview::execute(home, &Reviews::default(), session(home, Some(target)));
        assert!(matches!(result, Err(EditError::ReadOnly)));
    }
    fs::write(&config, "Include ../outside\nHost single\n").unwrap();
    assert_eq!(
        read::execute(home).create_reason,
        Some(EditReason::Incomplete)
    );
    assert!(matches!(
        preview::execute(home, &Reviews::default(), session(home, None)),
        Err(EditError::ReadOnly)
    ));
}
