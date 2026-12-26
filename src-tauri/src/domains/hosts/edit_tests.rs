#![cfg(any(target_os = "macos", target_os = "linux"))]

use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;

use tempfile::tempdir;

use super::types::{
    BlockSession, EditError, EditReason, HostBlock, HostDraft, HostPreview, Status,
};
use super::use_cases::{preview, read, save};
use preview::Reviews;

fn session(home: &Path, target: Option<&str>) -> BlockSession {
    let report = read::execute(home);
    BlockSession {
        revision: report.revision,
        row: target.map(|alias| {
            report
                .blocks
                .iter()
                .position(|block| block.aliases.iter().any(|a| a == alias))
                .unwrap()
        }),
        text: None,
        draft: Some(HostDraft {
            alias: "office".into(),
            destination: "work.example.org".into(),
            user: "alice".into(),
            port: "2201".into(),
            identities: vec!["~/Work Keys/office.pem".into(), "~/.ssh/second".into()],
        }),
    }
}

fn delete(home: &Path, reviews: &Reviews, aliases: &[&str]) -> Result<HostPreview, EditError> {
    let report = read::execute(home);
    let row = |alias: &&str| {
        let named = |block: &HostBlock| block.aliases.iter().any(|name| name == alias);
        report.blocks.iter().position(named).unwrap()
    };
    let rows: Vec<_> = aliases.iter().map(row).collect();
    preview::delete(home, reviews, &report.revision, &rows)
}

#[test]
fn deleting_several_hosts_removes_only_their_blocks_in_one_save() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    let path = root.join("config");
    fs::write(
        &path,
        "# top\nHost a\n  User a\nHost b\n  User b\n\n# keep\nHost c\n  User c\nHost d\n  User d",
    )
    .unwrap();
    let reviews = Reviews::default();
    let preview = delete(home, &reviews, &["d", "a", "b", "a"]).unwrap();
    let removed: Vec<_> = preview
        .diff
        .iter()
        .map(|entry| (entry.line, entry.text.as_str()))
        .collect();
    assert_eq!(
        removed,
        [
            (2, "Host a"),
            (3, "  User a"),
            (4, "Host b"),
            (5, "  User b"),
            (10, "Host d"),
            (11, "  User d")
        ]
    );
    save::execute(home, Some(&home.join("data")), &reviews, &preview.id).unwrap();
    assert_eq!(
        fs::read_to_string(&path).unwrap(),
        "# top\n\n# keep\nHost c\n  User c\n"
    );
}

#[test]
fn a_deletion_never_covers_two_files_or_part_of_a_selection() {
    let home = tempdir().unwrap();
    let home = home.path();
    let root = home.join(".ssh");
    fs::create_dir(&root).unwrap();
    fs::write(
        root.join("config"),
        "Include more\nHost a\n  User a\nHost b c\n  User b\n",
    )
    .unwrap();
    fs::write(root.join("more"), "Host other\n  User o\n").unwrap();
    let reviews = Reviews::default();
    for aliases in [["a", "other"], ["a", "b"]] {
        assert!(matches!(
            delete(home, &reviews, &aliases),
            Err(EditError::ReadOnly)
        ));
    }
    assert!(delete(home, &reviews, &[]).is_err());
}

#[test]
fn deleting_a_literal_host_requires_review_and_preserves_a_backup() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    let path = root.join("config");
    let before = "Host one\n  User alice\n\n# next\nHost two\n  User bob\n";
    fs::write(&path, before).unwrap();
    let reviews = Reviews::default();
    let preview = delete(home.path(), &reviews, &["one"]).unwrap();
    assert_eq!(fs::read_to_string(&path).unwrap(), before);
    assert!(preview.diff.iter().any(|line| line.text == "Host one"));
    let saved = save::execute(
        home.path(),
        Some(&home.path().join("data")),
        &reviews,
        &preview.id,
    )
    .unwrap();
    assert_eq!(
        fs::read_to_string(&path).unwrap(),
        "\n# next\nHost two\n  User bob\n"
    );
    let backup = home
        .path()
        .join(saved.backup.unwrap().strip_prefix("~/").unwrap());
    assert_eq!(fs::read_to_string(backup).unwrap(), before);
}

#[test]
fn deletion_rejects_a_changed_source_after_review() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    let path = root.join("config");
    fs::write(&path, "Host one\n  User alice\n").unwrap();
    let reviews = Reviews::default();
    let preview = delete(home.path(), &reviews, &["one"]).unwrap();
    fs::write(&path, "Host one\n  User bob\n").unwrap();
    assert!(matches!(
        save::execute(
            home.path(),
            Some(&home.path().join("data")),
            &reviews,
            &preview.id
        ),
        Err(EditError::Stale)
    ));
    assert_eq!(fs::read_to_string(path).unwrap(), "Host one\n  User bob\n");
}

#[test]
fn deletion_rejects_shared_and_pattern_blocks() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    fs::write(
        root.join("config"),
        "Host one two\n  User alice\nHost *\n  User bob\n",
    )
    .unwrap();
    let reviews = Reviews::default();
    for alias in ["one", "*"] {
        assert!(matches!(
            delete(home.path(), &reviews, &[alias]),
            Err(EditError::ReadOnly)
        ));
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
        save::execute(home, Some(&home.join("data")), &reviews, "unreviewed"),
        Err(EditError::Stale)
    ));
    assert!(!config.exists());
    let saved = save::execute(home, Some(&home.join("data")), &reviews, &preview.id).unwrap();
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
        save::execute(home, Some(&home.join("data")), &reviews, &preview.id),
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
    let saved = save::execute(home, Some(&home.join("data")), &reviews, &preview.id).unwrap();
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
        save::execute(home, Some(&home.join("data")), &reviews, &a.id),
        Err(EditError::Stale)
    ));
    fs::write(root.join("external.conf"), "Host office\n").unwrap();
    assert!(matches!(
        save::execute(home, Some(&home.join("data")), &reviews, &b.id),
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
fn unavailable_workspace_stops_rename_before_replacement() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    let path = root.join("config");
    fs::write(&path, "Host old\n").unwrap();
    let reviews = Reviews::default();
    let preview =
        preview::execute(home.path(), &reviews, session(home.path(), Some("old"))).unwrap();
    let other = crate::domains::workspace_guard(home.path()).unwrap();
    assert!(matches!(
        save::execute(home.path(), Some(home.path()), &reviews, &preview.id),
        Err(EditError::WorkspaceUnavailable)
    ));
    assert_eq!(fs::read_to_string(&path).unwrap(), "Host old\n");
    drop(other);
    assert!(crate::domains::workspace_guard(home.path()).is_ok());
    assert!(matches!(
        save::execute(home.path(), None, &reviews, &preview.id),
        Err(EditError::WorkspaceUnavailable)
    ));
    assert_eq!(fs::read_to_string(path).unwrap(), "Host old\n");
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
        save::execute(home, Some(&home.join("data")), &reviews, &preview.id),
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
    invalid.draft.as_mut().unwrap().identities = vec!["-----BEGIN PRIVATE KEY-----".into()];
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
fn edits_only_the_reviewed_wildcard_block_without_a_destination() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    let path = root.join("config");
    let original = "Host *\n  User first\nHost *\n  ServerAliveInterval 30 # original\nHost secret\n  ProxyCommand private\n";
    fs::write(&path, original).unwrap();
    let reviews = Reviews::default();
    let mut edit = BlockSession {
        revision: read::execute(home.path()).revision,
        row: Some(1),
        text: None,
        draft: Some(HostDraft {
            alias: "*".into(),
            destination: String::new(),
            user: "alice".into(),
            port: String::new(),
            identities: vec![],
        }),
    };
    let view = preview::read_block(home.path(), &edit).unwrap();
    assert_eq!(
        view.text,
        "Host *\n    User alice\n  ServerAliveInterval 30 # original\n"
    );
    edit.text = Some(view.text.replace("30", "60"));
    edit.draft = None;
    let review = preview::execute(home.path(), &reviews, edit).unwrap();
    assert_eq!(review.earlier, ["~/.ssh/config:1"]);
    assert!(!serde_json::to_string(&review).unwrap().contains("private"));
    assert_eq!(fs::read_to_string(&path).unwrap(), original);
    save::execute(
        home.path(),
        Some(&home.path().join("data")),
        &reviews,
        &review.id,
    )
    .unwrap();
    assert_eq!(
        fs::read_to_string(&path).unwrap(),
        original.replace(
            "  ServerAliveInterval 30",
            "    User alice\n  ServerAliveInterval 60"
        )
    );
}

#[test]
fn reviews_new_wildcard_against_earlier_literal_hosts_and_opens_partial_drafts() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    fs::write(root.join("config"), "Host demo\n  User alice\n").unwrap();
    let mut new = session(home.path(), None);
    for alias in ["", "reports", "reports finance"] {
        let draft = new.draft.as_mut().unwrap();
        draft.alias = alias.into();
        draft.destination.clear();
        let view = preview::read_block(home.path(), &new).unwrap();
        assert!(view.text.starts_with(&format!("Host {alias}\n")));
        assert!(view.text.contains("    User alice\n"));
    }
    new.text = Some("Host *\n    ServerAliveInterval 1m30s".into());
    new.draft = None;
    let preview = preview::execute(home.path(), &Reviews::default(), new).unwrap();
    assert_eq!(preview.earlier, ["~/.ssh/config:1"]);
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
    for target in ["direct", "indirect"] {
        let result = preview::execute(home, &Reviews::default(), session(home, Some(target)));
        assert!(matches!(result, Err(EditError::ReadOnly)));
    }
    fs::write(&config, "Include nested nested\nHost direct\n").unwrap();
    let included = session(home, Some("indirect"));
    assert!(matches!(
        preview::read_block(home, &included),
        Err(EditError::ReadOnly)
    ));
    assert!(matches!(
        preview::execute(home, &Reviews::default(), included),
        Err(EditError::ReadOnly)
    ));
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
