use super::*;

fn source(text: &str) -> Source {
    Source {
        path: "config".into(),
        id: Some((1, 1)),
        text: text.into(),
    }
}

fn host(line: usize, aliases: &[&str]) -> HostBlock {
    HostBlock {
        read_only: None,
        kind: Kind::Host,
        file: "~/.ssh/config".into(),
        line,
        aliases: aliases.iter().map(|s| (*s).into()).collect(),
        directives: vec![],
        conditions: vec![],
        settings: vec![],
    }
}

fn session(text: Option<&str>) -> BlockSession {
    BlockSession {
        revision: String::new(),
        row: Some(0),
        text: text.map(String::from),
        draft: None,
    }
}

#[test]
fn exposes_only_the_selected_rule_and_keeps_the_next_sections_comments() {
    let before = "User default\r\n# private\r\n";
    let selected = "  hOsT = *  # defaults\r\n\t# local\r\n\tForwardAgent no\r\n\t# trailing\r\n";
    let target = host(3, &["*"]);
    let report = HostReport::default();
    for next in ["HOST=next", "  Match all"] {
        let after = format!("\r\n# for next\r\n{next}\nUser other");
        let original = source(&format!("{before}{selected}{after}"));
        let opened = view(&report, &original, Some(&target), &session(None)).unwrap();
        assert_eq!(opened.text, selected);
        assert_eq!(opened.draft.alias, "*");
        assert_eq!(opened.draft.destination, "");

        let edited = session(Some(
            "  hOsT = *  # defaults\n\t# local\n\tForwardAgent yes\n\t# trailing",
        ));
        let change = apply(&report, &original, Some(&target), &edited).unwrap();
        assert_eq!(
            change.text,
            format!("{before}{}{after}", selected.replace("no", "yes"))
        );
        assert_eq!(change.line, 3);
        assert_eq!(
            change.diff,
            [
                DiffLine {
                    kind: DiffKind::Remove,
                    line: 5,
                    text: "\tForwardAgent no".into()
                },
                DiffLine {
                    kind: DiffKind::Add,
                    line: 5,
                    text: "\tForwardAgent yes".into()
                },
            ]
        );
    }
}

#[test]
fn overlays_only_first_scalars_and_ordered_identities_on_unsaved_text() {
    let target = host(1, &["*.test", "!skip"]);
    let original = source("Host *.test !skip\n  User old");
    let report = HostReport::default();
    let header = "Host  '*.test'\t!skip # rules";
    let raw = format!(
        "{header}\n  User = 'before' # first\n  User later\n  ProxyCommand keep %h\n  IdentityFile \"a # 1\"\n  IdentityFile b\n  # end"
    );
    let mut edit = session(Some(&raw));
    let opened = view(&report, &original, Some(&target), &edit).unwrap();
    assert_eq!(opened.draft.alias, "*.test !skip");
    assert_eq!(opened.draft.user, "before");
    assert_eq!(opened.draft.identities, ["a # 1", "b"]);
    let mut draft = opened.draft;
    draft.user = "after".into();
    draft.identities.reverse();
    edit.draft = Some(draft);
    let changed = apply(&report, &original, Some(&target), &edit).unwrap();
    assert_eq!(
        changed.text,
        format!(
            "{header}\n  User = 'after' # first\n  User later\n  ProxyCommand keep %h\n  IdentityFile \"b\"\n  IdentityFile \"a # 1\"\n  # end"
        )
    );
    edit.draft.as_mut().unwrap().user.clear();
    let removed = view(&report, &original, Some(&target), &edit).unwrap();
    assert_eq!(removed.draft.user, "later");
    assert!(removed.text.contains("  # first\n  User later\n"));
}

#[test]
fn edits_repeated_aliases_without_permitting_new_collisions() {
    let report = HostReport {
        blocks: vec![
            host(1, &["db"]),
            host(2, &["DB"]),
            host(3, &["web", "cache"]),
        ],
        ..Default::default()
    };
    let target = Some(&report.blocks[1]);
    let original = source("Host db\nHost DB\nHost web cache\n");
    let mut edit = session(None);
    let mut draft = view(&report, &original, target, &edit).unwrap().draft;
    draft.port = "2222".into();
    edit.draft = Some(draft);
    let changed = apply(&report, &original, target, &edit).unwrap();
    assert_eq!(
        changed.text,
        "Host db\nHost DB\n    Port 2222\nHost web cache\n"
    );
    for text in ["Host DB Web", "Host x 'CACHE'", "Host x X", "Host db DB"] {
        assert!(matches!(
            apply(&report, &original, target, &session(Some(text))),
            Err(EditError::Collision)
        ));
    }
    let renamed = session(Some("Host db *.test\n  Port 2222"));
    assert_eq!(
        view(&report, &original, target, &renamed)
            .unwrap()
            .draft
            .alias,
        "db *.test"
    );
}

#[test]
fn shifted_commands_and_comments_take_priority_over_a_repeated_option() {
    let before = "Compression no\nProxyCommand private\n# private\nCompression yes";
    let after = "ProxyCommand private\n# private\nCompression no\nBatchMode yes";
    let changes = diff(before, after, 1).unwrap();
    assert_eq!(
        changes
            .iter()
            .map(|change| (change.line, change.text.as_str()))
            .collect::<Vec<_>>(),
        [
            (1, "Compression no"),
            (4, "Compression yes"),
            (3, "Compression no"),
            (4, "BatchMode yes")
        ]
    );
}

#[test]
fn balanced_insert_and_delete_hide_the_unchanged_shifted_command() {
    let changes = diff(
        "Compression no\nProxyCommand private",
        "ProxyCommand private\nBatchMode yes",
        7,
    )
    .unwrap();
    assert_eq!(
        changes,
        [
            DiffLine {
                kind: DiffKind::Remove,
                line: 7,
                text: "Compression no".into()
            },
            DiffLine {
                kind: DiffKind::Add,
                line: 8,
                text: "BatchMode yes".into()
            },
        ]
    );
}

#[test]
fn repeated_switch_edits_cannot_match_across_an_unchanged_command() {
    let before = "Compression no\nProxyCommand private\n# private\nCompression yes";
    let after = "Compression yes\nProxyCommand private\n# private\nCompression no";
    let changes = diff(before, after, 2).unwrap();
    assert_eq!(
        changes
            .iter()
            .map(|change| (change.line, change.text.as_str()))
            .collect::<Vec<_>>(),
        [
            (2, "Compression no"),
            (2, "Compression yes"),
            (5, "Compression yes"),
            (5, "Compression no")
        ]
    );
}

#[test]
fn preview_omits_unchanged_commands_and_comments_between_edits() {
    let before =
        "Host demo\n  Compression no\n  ProxyCommand private\n  # private\n  ServerAliveInterval 5";
    let after = "Host demo\n  Compression yes\n  BatchMode yes\n  ProxyCommand private\n  # private\n  ServerAliveInterval 30";
    let changes = diff(before, after, 8).unwrap();
    assert_eq!(
        changes
            .iter()
            .map(|change| (change.line, change.text.as_str()))
            .collect::<Vec<_>>(),
        [
            (9, "  Compression no"),
            (9, "  Compression yes"),
            (10, "  BatchMode yes"),
            (12, "  ServerAliveInterval 5"),
            (13, "  ServerAliveInterval 30")
        ]
    );
}

#[test]
fn preserves_line_endings_and_trims_unchanged_diff_suffix() {
    let report = HostReport::default();
    let original = source("Host *\r\n  User old\r\n  Unknown value");
    let host = host(1, &["*"]);
    let target = Some(&host);
    let mut edit = session(Some("Host *\n  User old\n  Unknown value\n"));
    edit.draft = Some(view(&report, &original, target, &edit).unwrap().draft);
    assert!(matches!(
        apply(&report, &original, target, &edit),
        Err(EditError::NoChanges)
    ));
    edit.text = Some("Host *\n  User old\n  # note\n  Unknown value\n".into());
    let change = apply(&report, &original, target, &edit).unwrap();
    assert_eq!(
        change.text,
        "Host *\r\n  User old\r\n  # note\r\n  Unknown value"
    );
    assert_eq!(
        change.diff,
        [DiffLine {
            kind: DiffKind::Add,
            line: 3,
            text: "  # note".into()
        }]
    );
}

#[test]
fn inserting_lines_does_not_rewrite_mixed_endings_in_an_unchanged_suffix() {
    let report = HostReport::default();
    let original = source("Host *\r\n  Port ssh\n  User old\r\n");
    let target = host(1, &["*"]);
    let edit = session(Some("Host *\n  # comment\n  Port ssh\n  User old\n"));
    let change = apply(&report, &original, Some(&target), &edit).unwrap();
    assert_eq!(
        change.text,
        "Host *\r\n  # comment\r\n  Port ssh\n  User old\r\n"
    );
    assert_eq!(
        change.diff,
        [DiffLine {
            kind: DiffKind::Add,
            line: 2,
            text: "  # comment".into()
        }]
    );
}

#[test]
fn deleting_the_only_crlf_line_does_not_move_its_ending_to_the_next_line() {
    let original = source("Host *\n# drop\r\nUser old\nPort 22\n");
    let raw = "Host *\nUser old\nPort 23\n";
    let target = host(1, &["*"]);
    let changed = apply(
        &HostReport::default(),
        &original,
        Some(&target),
        &session(Some(raw)),
    )
    .unwrap();
    assert_eq!(changed.text, raw);
}

#[test]
fn preserves_mixed_ending_lines_between_two_independent_edits() {
    let original = source("Host *\r\n  User old\n  Port 22\r\n  ForwardAgent no\n");
    let raw = "Host *\r\n  # note\r\n  User old\n  Port 22\r\n  ForwardAgent yes\n";
    let target = host(1, &["*"]);
    let changed = apply(
        &HostReport::default(),
        &original,
        Some(&target),
        &session(Some(raw)),
    )
    .unwrap();
    assert_eq!(changed.text, raw);
}

#[test]
fn rejects_invalid_new_settings_without_invalidating_untouched_options() {
    let original = source("Host *\n  ServerAliveInterval vendor\n");
    let target = host(1, &["*"]);
    let report = HostReport::default();
    let edit = |text: &str| apply(&report, &original, Some(&target), &session(Some(text)));
    for invalid in [
        "ForwardAgent maybe",
        "ServerAliveInterval nonsense",
        "TCPKeepAlive later",
        "ServerAliveCountMax -2",
        "StrictHostKeyChecking wrong",
    ] {
        assert!(matches!(
            edit(&format!("Host *\n  {invalid}")),
            Err(EditError::InvalidBlock)
        ));
    }
    assert!(edit("Host *\n  ForwardAgent $SSH_AUTH_SOCK\n  ServerAliveInterval vendor").is_ok());
}

#[test]
fn builds_a_new_block_then_appends_its_edited_source_after_match() {
    let original = source("Match all\r\n  User old");
    let report = HostReport::default();
    let mut edit = BlockSession {
        row: None,
        draft: Some(HostDraft {
            alias: "demo".into(),
            destination: "demo.example".into(),
            user: String::new(),
            port: String::new(),
            identities: vec!["~/My Key".into()],
        }),
        ..session(None)
    };
    let opened = view(&report, &original, None, &edit).unwrap();
    assert_eq!(
        opened.text,
        "Host demo\r\n    HostName demo.example\r\n    IdentityFile \"~/My Key\"\r\n"
    );
    edit.draft = None;
    edit.text = Some("Host demo *.demo\n  ServerAliveInterval 30".into());
    let change = apply(&report, &original, None, &edit).unwrap();
    assert_eq!(
        change.text,
        "Match all\r\n  User old\r\n\r\nHost demo *.demo\r\n  ServerAliveInterval 30\r\n"
    );
    assert_eq!(change.line, 4);
    assert_eq!(change.diff[0].line, 4);
    assert_eq!(change.diff[1].line, 5);
}

#[test]
fn rejects_unscoped_unsafe_or_malformed_raw_source_before_display_or_save() {
    let report = HostReport::default();
    let original = source("Host *\n");
    let target = host(1, &["*"]);
    for text in [
        "",
        "# comment\nHost *",
        "User name",
        "Match all",
        "Host",
        "Host *\nhOsT=x",
        "Host *\n  MATCH all",
        "Host *\n INCLUDE = nested",
        "Host *\nPort 65536",
        "Host *\nPort 0",
        "Host *\nUnclosed 'quote",
        "Host *\nIdentityFile ${HOME/file",
        "Host *\nIdentityFile %Q",
        "Host *\n# -----BEGIN OPENSSH PRIVATE KEY-----",
        "Host *\n# PuTTY-User-Key-File-3: ssh-ed25519",
        "Host *\n# hidden\0",
        "Host *\rInclude other",
    ] {
        let edit = session(Some(text));
        assert!(matches!(
            view(&report, &original, Some(&target), &edit),
            Err(EditError::InvalidBlock)
        ));
        assert!(matches!(
            apply(&report, &original, Some(&target), &edit),
            Err(EditError::InvalidBlock)
        ));
    }
}

#[test]
fn refuses_oversized_lines_and_replacements() {
    let report = HostReport::default();
    let target = host(1, &["*"]);
    let original = source("Host *\n");
    let long = session(Some(&format!("Host *\n  Unknown {}", "a".repeat(8192))));
    assert!(matches!(
        apply(&report, &original, Some(&target), &long),
        Err(EditError::Limit)
    ));
    let full = source(&"#".repeat(BYTE_LIMIT));
    assert!(matches!(
        apply(&report, &full, None, &session(Some("Host new"))),
        Err(EditError::Limit)
    ));
}
