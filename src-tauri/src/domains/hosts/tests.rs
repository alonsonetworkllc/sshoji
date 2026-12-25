use std::fs;

use serde_json::json;
use tempfile::{TempDir, tempdir};

use super::types::{Code, Kind, Status};
use super::use_cases::read::execute;

fn home(config: &[u8]) -> TempDir {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    fs::write(root.join("config"), config).unwrap();
    home
}

#[test]
fn reports_only_declared_values_with_source_locations() {
    let input = b"# comment\r\nUser = default\r\n\
        hOsT=web web-alt *.example !old\r\n\
        HostName reports.example.org # inline\r\n\
        PORT 2222\r\n\
        IdentityFile \"~/Work #1/reports.pem\"\r\n\
        IdentityFile none\r\n\
        Host web\r\n\
        User analyst";
    let home = home(input);
    let report = execute(home.path());
    let file = "~/.ssh/config";
    assert_eq!(
        serde_json::to_value(&report).unwrap(),
        json!({
            "revision": report.revision, "createReason": report.create_reason,
            "status": "ready", "diagnostics": [], "blocks": [
                {"kind": "global", "readOnly": "conditional", "file": file, "line": 2, "aliases": [], "conditions": [],
                 "settings": [{"name": "User", "value": "default", "file": file, "line": 2}]},
                {"kind": "host", "readOnly": report.create_reason, "file": file, "line": 3, "aliases": ["web", "web-alt", "*.example", "!old"],
                 "conditions": [], "settings": [
                     {"name": "HostName", "value": "reports.example.org", "file": file, "line": 4},
                     {"name": "Port", "value": "2222", "file": file, "line": 5},
                     {"name": "IdentityFile", "value": "~/Work #1/reports.pem", "file": file, "line": 6},
                     {"name": "IdentityFile", "value": "none", "file": file, "line": 7}
                 ]},
                {"kind": "host", "readOnly": report.create_reason, "file": file, "line": 8, "aliases": ["web"], "conditions": [],
                 "settings": [{"name": "User", "value": "analyst", "file": file, "line": 9}]}
            ]
        })
    );
    assert_eq!(fs::read(home.path().join(".ssh/config")).unwrap(), input);
}

#[test]
fn keeps_hashes_inside_words_and_literal_backslashes_in_quoted_paths() {
    let home = home(
        br#"Host db#1 # comment
IdentityFile ~/client#2/key
IdentityFile "dir\ name/key"
IdentityFile other\ key
"#,
    );
    let report = execute(home.path());
    assert_eq!(report.status, Status::Ready);
    let block = &report.blocks[0];
    assert_eq!(block.aliases, ["db#1"]);
    assert_eq!(block.settings[0].value, "~/client#2/key");
    assert_eq!(block.settings[1].value, r"dir\ name/key");
    assert_eq!(block.settings[2].value, "other key");
}

#[test]
fn expands_in_place_preserving_nested_conditions_and_restoring_the_caller() {
    let home =
        home(b"Host *.example\nInclude d?/[ab].conf \"~/.ssh/more hosts\"\nPort 22\nHost last\n");
    let root = home.path().join(".ssh");
    fs::create_dir(root.join("d1")).unwrap();
    fs::write(root.join("d1/b.conf"), "Host b").unwrap();
    fs::write(
        root.join("d1/a.conf"),
        "IdentityFile first\nCompression yes\nMatch user alice\nInclude nested\nUser local\n",
    )
    .unwrap();
    fs::write(root.join("nested"), "Host nested\nInclude config").unwrap();
    fs::write(root.join("more hosts"), "Host tail").unwrap();
    let report = execute(home.path());
    let blocks = &report.blocks;
    assert_eq!(report.status, Status::Ready);
    assert_eq!(blocks.len(), 6);
    assert_eq!(blocks[0].aliases, ["*.example"]);
    assert_eq!(blocks[0].settings[0].file, "~/.ssh/d1/a.conf");
    assert_eq!(blocks[0].settings[0].value, "first");
    assert_eq!(blocks[0].directives[0].file, "~/.ssh/d1/a.conf");
    assert_eq!(blocks[0].directives[0].line, 2);
    assert_eq!(blocks[0].settings[1].value, "22");
    assert_eq!(blocks[1].kind, Kind::Match);
    assert_eq!(blocks[1].conditions, ["Host *.example", "user"]);
    assert_eq!(blocks[1].settings[0].value, "local");
    assert_eq!(blocks[2].aliases, ["nested"]);
    assert_eq!(blocks[2].conditions, ["Host *.example", "Match user"]);
    assert_eq!(blocks[3].aliases, ["b"]);
    assert_eq!(blocks[3].conditions, ["Host *.example"]);
    assert_eq!(blocks[4].aliases, ["tail"]);
    assert_eq!(blocks[4].conditions, ["Host *.example"]);
    assert_eq!(blocks[5].aliases, ["last"]);
    assert!(blocks[5].conditions.is_empty());
    assert_eq!(report.diagnostics.len(), 1);
    assert_eq!(report.diagnostics[0].code, Code::Cycle);
    assert_eq!(report.diagnostics[0].file, "~/.ssh/nested");
    assert_eq!(report.diagnostics[0].line, 2);
}

#[test]
fn shows_declared_options_in_order_but_only_discloses_recognized_scalar_values() {
    let home = home(b"Host demo\n  Compression YES # internal\n  ServerAliveInterval=5m\n  ServerAliveInterval 30\n  ProxyCommand secret\n  ProxyJump None\n  ForwardAgent /secret\n  Vendor secret\n  BatchMode secret\n");
    let report = execute(home.path());
    let directives = &report.blocks[0].directives;
    assert_eq!(
        directives
            .iter()
            .map(|item| (item.name.as_str(), item.value.as_deref()))
            .collect::<Vec<_>>(),
        [
            ("Compression", Some("YES")),
            ("ServerAliveInterval", Some("5m")),
            ("ServerAliveInterval", Some("30")),
            ("ProxyCommand", None),
            ("ProxyJump", Some("None")),
            ("ForwardAgent", None),
            ("Vendor", None),
            ("BatchMode", None)
        ]
    );
    assert!(!serde_json::to_string(&report).unwrap().contains("secret"));
}

#[test]
fn never_executes_or_serializes_commands_unknown_values_or_key_material() {
    let home = tempdir().unwrap();
    let root = home.path().join(".ssh");
    fs::create_dir(&root).unwrap();
    let marker = home.path().join("sentinel");
    let command = format!("touch {}", marker.display());
    fs::write(
        root.join("config"),
        format!(
            "Match !exec \"{command}\" host private-host\nProxyCommand {command}\n\
             UnknownOption confidential\nUser reader\nInclude key\n"
        ),
    )
    .unwrap();
    fs::write(
        root.join("key"),
        "-----BEGIN OPENSSH PRIVATE KEY-----\nHost secret\n-----END OPENSSH PRIVATE KEY-----",
    )
    .unwrap();
    let report = execute(home.path());
    assert!(!marker.exists());
    assert_eq!(report.blocks.len(), 1);
    assert_eq!(report.blocks[0].conditions, ["!exec", "host"]);
    assert_eq!(report.blocks[0].settings[0].value, "reader");
    let reply = serde_json::to_string(&report).unwrap();
    for sensitive in [
        "touch",
        "sentinel",
        "private-host",
        "confidential",
        "secret",
        "PRIVATE KEY",
    ] {
        assert!(!reply.contains(sensitive));
    }
}

#[test]
fn distinguishes_missing_empty_unreadable_and_invalid_sources() {
    let empty = tempdir().unwrap();
    assert_eq!(execute(empty.path()).status, Status::Missing);
    let home = home(b" # only a comment\n\n");
    let config = home.path().join(".ssh/config");
    assert_eq!(execute(home.path()).status, Status::Empty);
    fs::write(&config, b"Host bad\xff").unwrap();
    assert_eq!(execute(home.path()).status, Status::Malformed);
    fs::remove_file(&config).unwrap();
    assert_eq!(execute(home.path()).status, Status::Missing);
    fs::create_dir(&config).unwrap();
    assert_eq!(execute(home.path()).status, Status::Unreadable);
}

#[test]
fn reports_malformed_lines_without_attaching_orphaned_values() {
    let home = home(b"Host good\nPort 70000\nUser two words\nHost\nUser orphan\nMatch exec\nInclude \"bad\nHost next\n");
    let report = execute(home.path());
    assert_eq!(report.status, Status::Malformed);
    assert_eq!(report.blocks.len(), 2);
    assert!(report.blocks[0].settings.is_empty());
    assert_eq!(report.blocks[1].aliases, ["next"]);
    assert_eq!(
        report
            .diagnostics
            .iter()
            .map(|d| d.line)
            .collect::<Vec<_>>(),
        [2, 3, 4, 6, 7]
    );
}

#[test]
fn refuses_outside_paths_and_expansions_but_revisits_completed_includes() {
    let home = home(b"");
    let root = home.path().join(".ssh");
    fs::write(home.path().join("outside"), "Host leaked").unwrap();
    fs::write(root.join("allowed"), "Host safe").unwrap();
    fs::write(
        root.join("config"),
        format!(
            "Include ../outside ~/outside \"{}\"\nInclude $HOME %h ~other/config **/file\n\
             Include missing\nInclude allowed \"{}\"\n",
            home.path().join("outside").display(),
            root.join("allowed").display()
        ),
    )
    .unwrap();
    let report = execute(home.path());
    assert_eq!(report.blocks.len(), 2);
    assert!(report.blocks.iter().all(|b| b.aliases == ["safe"]));
    assert_eq!(
        report
            .diagnostics
            .iter()
            .map(|d| d.code)
            .collect::<Vec<_>>(),
        [
            Code::Outside,
            Code::Outside,
            Code::Outside,
            Code::Unsupported,
            Code::Unsupported,
            Code::Unsupported,
            Code::Unsupported,
            Code::Unreadable
        ]
    );
}

#[cfg(unix)]
#[test]
fn refuses_linked_roots_files_glob_directories_and_sockets() {
    use std::os::unix::fs::symlink;

    let home = home(b"Include link hard dir/* d*/* socket\nHost safe");
    let root = home.path().join(".ssh");
    let outside = tempdir().unwrap();
    fs::write(outside.path().join("x"), "Host leaked").unwrap();
    symlink(outside.path().join("x"), root.join("link")).unwrap();
    fs::hard_link(outside.path().join("x"), root.join("hard")).unwrap();
    symlink(outside.path(), root.join("dir")).unwrap();
    let _socket = std::os::unix::net::UnixListener::bind(root.join("socket")).unwrap();
    let report = execute(home.path());
    assert_eq!(report.blocks.len(), 1);
    assert_eq!(report.blocks[0].aliases, ["safe"]);
    assert_eq!(report.diagnostics.len(), 5);
    let linked = tempdir().unwrap();
    symlink(&root, linked.path().join(".ssh")).unwrap();
    assert_eq!(execute(linked.path()).status, Status::Unreadable);
    fs::remove_file(root.join("config")).unwrap();
    symlink(root.join("absent"), root.join("config")).unwrap();
    assert_eq!(execute(home.path()).status, Status::Unreadable);
}

#[test]
fn limits_wide_globs_and_long_lines_without_echoing_the_input() {
    let config = format!("Include *a*a*a*\nHost {}\nHost safe", "x".repeat(16_384));
    let home = home(config.as_bytes());
    let report = execute(home.path());
    assert_eq!(report.blocks.len(), 1);
    assert_eq!(report.blocks[0].aliases, ["safe"]);
    assert_eq!(report.diagnostics.len(), 2);
    assert!(report.diagnostics.iter().all(|d| d.code == Code::Limit));
}

#[test]
fn wildcard_parents_ignore_files_and_absent_children_without_losing_real_matches() {
    let home = home(b"Include */hosts\n");
    let root = home.path().join(".ssh");
    for n in 0..260 {
        fs::write(root.join(format!("file{n}")), "not a directory").unwrap();
    }
    fs::create_dir(root.join("empty")).unwrap();
    fs::create_dir(root.join("work")).unwrap();
    fs::write(root.join("work/hosts"), "Host late").unwrap();
    let report = execute(home.path());
    assert!(report.diagnostics.is_empty());
    assert_eq!(report.blocks[0].aliases, ["late"]);
}

#[test]
fn diagnoses_unmatched_quotes_and_outside_includes_even_after_invalid_headers() {
    let home =
        home(b"Host safe\nProxyCommand \"unfinished\nHost\nInclude ../outside\nInclude ignored\n");
    fs::write(home.path().join(".ssh/ignored"), "Host wrong").unwrap();
    let report = execute(home.path());
    assert_eq!(report.blocks.len(), 1);
    assert_eq!(
        report
            .diagnostics
            .iter()
            .map(|d| (d.line, d.code))
            .collect::<Vec<_>>(),
        [
            (2, Code::Malformed),
            (3, Code::Malformed),
            (4, Code::Outside)
        ]
    );
}

#[test]
fn empty_tag_and_command_criteria_keep_settings_and_nested_includes_in_scope() {
    let home = home(b"Match tagged \"\" command \"\" user confidential\nPort 2222\nInclude nested");
    fs::write(home.path().join(".ssh/nested"), "Host internal").unwrap();
    let report = execute(home.path());
    assert_eq!(report.status, Status::Ready);
    assert_eq!(report.blocks[0].conditions, ["tagged", "command", "user"]);
    assert_eq!(report.blocks[0].settings[0].value, "2222");
    assert_eq!(report.blocks[1].aliases, ["internal"]);
    assert_eq!(report.blocks[1].conditions, ["Match tagged command user"]);
    assert!(
        !serde_json::to_string(&report)
            .unwrap()
            .contains("confidential")
    );
}

#[test]
fn preserves_service_names_and_redacts_equals_form_match_arguments() {
    let home = home(b"Match user=alice !exec=\"sensitive command\"\nPort ssh\nInclude nested");
    fs::write(home.path().join(".ssh/nested"), "Host internal").unwrap();
    let report = execute(home.path());
    assert_eq!(report.status, Status::Ready);
    assert_eq!(report.blocks[0].conditions, ["user", "!exec"]);
    assert_eq!(report.blocks[0].settings[0].value, "ssh");
    assert_eq!(report.blocks[1].conditions, ["Match user !exec"]);
    let json = serde_json::to_string(&report).unwrap();
    assert!(!json.contains("alice") && !json.contains("sensitive"));
}

#[test]
fn bounds_deep_includes_without_losing_later_hosts() {
    let home = home(b"Include 0\nHost after");
    for n in 0..32 {
        fs::write(
            home.path().join(format!(".ssh/{n}")),
            format!("Include {}", n + 1),
        )
        .unwrap();
    }
    let report = execute(home.path());
    assert_eq!(report.diagnostics[0].code, Code::Limit);
    assert_eq!(report.blocks[0].aliases, ["after"]);
}
