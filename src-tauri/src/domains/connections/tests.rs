use super::use_cases::ping;
use super::*;
use std::fs;
use std::os::unix::fs::PermissionsExt;

fn fixture(config: &str) -> tempfile::TempDir {
    let home = tempfile::tempdir().unwrap();
    fs::create_dir(home.path().join(".ssh")).unwrap();
    fs::set_permissions(home.path().join(".ssh"), fs::Permissions::from_mode(0o700)).unwrap();
    fs::write(home.path().join(".ssh/config"), config).unwrap();
    home
}

#[test]
fn plans_only_selected_declared_key_and_current_revision() {
    let home = fixture(
        "Host work\n HostName 127.0.0.1\n User alice\n Port 2222\n IdentityFile ~/.ssh/one\n IdentityFile ~/.ssh/two\n",
    );
    let report = read::execute(home.path());
    assert!(matches!(
        plan(home.path(), &report, &report.revision, 0, None),
        Err(Outcome::MultipleIdentities)
    ));
    let selected = plan(
        home.path(),
        &report,
        &report.revision,
        0,
        Some("~/.ssh/two"),
    )
    .unwrap();
    assert_eq!(selected.host, "127.0.0.1");
    assert_eq!(selected.port, 2222);
    assert_eq!(selected.key, home.path().join(".ssh/two"));
    assert!(matches!(
        plan(home.path(), &report, "stale", 0, Some("~/.ssh/two")),
        Err(Outcome::Stale)
    ));
    assert!(matches!(
        plan(
            home.path(),
            &report,
            &report.revision,
            0,
            Some("/tmp/unassigned")
        ),
        Err(Outcome::IdentityNotAssigned)
    ));
}

fn session(revision: &str, row: Option<usize>, user: &str, key: &str) -> BlockSession {
    BlockSession {
        revision: revision.into(),
        row,
        text: None,
        draft: Some(HostDraft {
            alias: "work".into(),
            destination: "127.0.0.1".into(),
            user: user.into(),
            port: "2222".into(),
            identities: vec![key.into()],
        }),
    }
}

#[test]
fn plans_an_edited_host_in_an_included_file_without_writing() {
    let home = fixture("Include work\nHost *\n User fallback\n");
    let file = home.path().join(".ssh/work");
    let saved = "Host first\n User x\nHost work\n User alice\n IdentityFile ~/.ssh/one\n";
    fs::write(&file, saved).unwrap();
    let revision = read::execute(home.path()).revision;

    let (report, row) = preview::draft(
        home.path(),
        &session(&revision, Some(1), "bob", "~/.ssh/two"),
    )
    .unwrap();
    let target = plan(home.path(), &report, &revision, row, None).unwrap();
    assert_eq!(
        (target.host.as_str(), target.user.as_str(), target.port),
        ("127.0.0.1", "bob", 2222)
    );
    assert_eq!(target.key, home.path().join(".ssh/two"));
    assert_eq!(fs::read_to_string(&file).unwrap(), saved);

    // Clearing the user falls through to the inherited one, as it would after a save.
    let (report, row) =
        preview::draft(home.path(), &session(&revision, Some(1), "", "~/.ssh/two")).unwrap();
    let target = plan(home.path(), &report, &revision, row, None).unwrap();
    assert_eq!(target.user, "fallback");

    fs::write(&file, format!("{saved}\n")).unwrap();
    assert!(matches!(
        execute_draft(
            home.path(),
            &session(&revision, Some(1), "bob", "~/.ssh/two")
        ),
        Outcome::Stale
    ));
}

#[test]
fn plans_a_new_host_with_and_without_a_config_file() {
    let home = fixture("Host other\n User x\n");
    let config = home.path().join(".ssh/config");
    for exists in [true, false] {
        if !exists {
            fs::remove_file(&config).unwrap();
        }
        let revision = read::execute(home.path()).revision;
        let (report, row) =
            preview::draft(home.path(), &session(&revision, None, "bob", "~/.ssh/id")).unwrap();
        let target = plan(home.path(), &report, &revision, row, None).unwrap();
        assert_eq!(target.user, "bob");
        assert_eq!(config.exists(), exists);
    }
}

#[test]
fn explains_a_new_host_without_an_ssh_directory() {
    let home = tempfile::tempdir().unwrap();
    let revision = read::execute(home.path()).revision;
    assert!(matches!(
        execute_draft(home.path(), &session(&revision, None, "bob", "~/.ssh/id")),
        Outcome::MissingKnownHosts
    ));
    assert!(!home.path().join(".ssh").exists());
}

#[test]
fn plans_a_host_after_its_unsupported_directive_is_removed() {
    let home = fixture(
        "Host work\n HostName 127.0.0.1\n User alice\n IdentityFile ~/.ssh/one\n ProxyJump gate\n",
    );
    let report = read::execute(home.path());
    assert!(matches!(
        plan(home.path(), &report, &report.revision, 0, None),
        Err(Outcome::UnsupportedDirective(_))
    ));
    let mut edited = session(&report.revision, Some(0), "bob", "~/.ssh/one");
    edited.text =
        Some("Host work\n HostName 127.0.0.1\n User alice\n IdentityFile ~/.ssh/one\n".into());
    let (drafted, row) = preview::draft(home.path(), &edited).unwrap();
    let target = plan(home.path(), &drafted, &report.revision, row, None).unwrap();
    assert_eq!((target.user.as_str(), target.port), ("bob", 2222));
}

#[test]
fn keeps_refusing_untrusted_sources_for_drafts() {
    let home = fixture("Include shared\nHost work\n User alice\n IdentityFile ~/.ssh/one\n");
    let shared = home.path().join(".ssh/shared");
    fs::write(&shared, "Host *\n HostName localhost\n").unwrap();
    fs::set_permissions(&shared, fs::Permissions::from_mode(0o666)).unwrap();
    let revision = read::execute(home.path()).revision;
    assert!(matches!(
        execute_draft(
            home.path(),
            &session(&revision, Some(1), "bob", "~/.ssh/one")
        ),
        Outcome::UntrustedConfig
    ));
}

#[test]
fn explains_planning_refusals_without_values() {
    for (config, expected) in [
        ("Host work\n IdentityFile ~/.ssh/id\n", "missingUser"),
        ("Host work\n User alice\n", "missingIdentity"),
        (
            "Host work\n User alice\n IdentityFile relative\n",
            "unresolvedIdentity",
        ),
        (
            "Host work\n User alice\n IdentityFile ~/.ssh/id\n ProxyCommand secret-value\n",
            "unsupportedDirective",
        ),
        (
            "Host work\n User alice\n IdentityFile ~/.ssh/id\n SecretValue hidden\n",
            "unsupported",
        ),
    ] {
        let home = fixture(config);
        let report = read::execute(home.path());
        let result = plan(home.path(), &report, &report.revision, 0, None).unwrap_err();
        let serialized = serde_json::to_string(&result).unwrap();
        assert!(serialized.contains(expected), "{serialized}");
        assert!(!serialized.contains("secret-value"));
        assert!(!serialized.contains("SecretValue"));
        if expected == "unsupportedDirective" {
            assert!(serialized.contains("ProxyCommand"));
        }
    }
}

#[test]
fn distinguishes_missing_known_hosts_from_untrusted_files() {
    let home = fixture("Host work\n User alice\n IdentityFile ~/.ssh/id\n");
    let root = home.path().canonicalize().unwrap();

    assert!(matches!(
        transport::load_hosts(&root),
        Err(Outcome::MissingKnownHosts)
    ));

    let known_hosts = home.path().join(".ssh/known_hosts");
    fs::write(&known_hosts, "").unwrap();
    fs::set_permissions(&known_hosts, fs::Permissions::from_mode(0o666)).unwrap();
    assert!(matches!(
        transport::load_hosts(&root),
        Err(Outcome::HostKey)
    ));
}

#[test]
fn rejects_writable_target_and_inherited_sources() {
    for file in ["config", "shared"] {
        let home = fixture("Include shared\nHost work\n User alice\n IdentityFile ~/.ssh/one\n");
        let ssh = home.path().join(".ssh");
        fs::write(ssh.join("shared"), "Host *\n HostName localhost\n").unwrap();
        let report = read::execute(home.path());
        let row = report
            .blocks
            .iter()
            .position(|block| block.aliases == ["work"])
            .unwrap();
        assert!(plan(home.path(), &report, &report.revision, row, None).is_ok());

        fs::set_permissions(ssh.join(file), fs::Permissions::from_mode(0o666)).unwrap();
        let report = read::execute(home.path());
        assert!(matches!(
            plan(home.path(), &report, &report.revision, row, None),
            Err(Outcome::UntrustedConfig)
        ));
    }
}

#[test]
fn rejects_hooks_conditional_and_ambiguous_target() {
    for config in [
        "Host work other\n User alice\n IdentityFile ~/.ssh/id\n",
        "Host work\n User alice\n IdentityFile ~/.ssh/id\n Match exec evil\n User bob\n",
    ] {
        let home = fixture(config);
        let report = read::execute(home.path());
        assert!(matches!(
            plan(home.path(), &report, &report.revision, 0, None),
            Err(Outcome::AmbiguousTarget | Outcome::ConditionalConfig)
        ));
    }
}

fn ping_config(text: &str) -> (tempfile::TempDir, String) {
    let home = fixture(text);
    let revision = read::execute(home.path()).revision;
    (home, revision)
}

#[test]
fn pings_the_effective_host_and_port_without_a_user_or_key() {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    let (home, revision) = ping_config(&format!(
        "Host work\n Port {port}\n Port 1\n ProxyJump none\nHost *\n HostName localhost\n Compression yes\n ProxyCommand secret\n"
    ));
    let result = ping::execute(home.path(), &revision, 0);
    assert!(
        matches!(result, PingOutcome::Reachable(1..=3000)),
        "{result:?}"
    );
    assert!(listener.accept().is_ok());

    // A process started by another test can briefly hold a copy of the socket.
    drop(listener);
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(5);
    loop {
        let result = ping::execute(home.path(), &revision, 0);
        if result == PingOutcome::Unreachable {
            break;
        }
        assert!(std::time::Instant::now() < deadline, "{result:?}");
        std::thread::sleep(std::time::Duration::from_millis(50));
    }
}

#[test]
fn refuses_to_ping_a_host_behind_a_proxy_or_an_unclear_target() {
    for (config, expected) in [
        ("Host work\nHost *\n ProxyJump gate\n", "proxied"),
        ("Host work\n ProxyCommand nc %h %p\n", "proxied"),
        ("Host work\n Port 0\n", "untrustedConfig"),
        ("Host work\n HostName %h.example\n", "invalidTarget"),
        ("Host work other\n", "ambiguousTarget"),
        (
            "Host work\nMatch exec evil\n User bob\n",
            "conditionalConfig",
        ),
        ("Host work\nInclude /etc/ssh/other\n", "untrustedConfig"),
    ] {
        let (home, revision) = ping_config(config);
        let result = ping::execute(home.path(), &revision, 0);
        assert_eq!(serde_json::to_value(result).unwrap(), expected, "{config}");
        let result = ping::execute(home.path(), "old", 0);
        assert_eq!(serde_json::to_value(result).unwrap(), "stale");
    }
    assert_eq!(
        serde_json::to_value(PingOutcome::Reachable(23)).unwrap(),
        serde_json::json!({ "reachable": 23 })
    );
}
