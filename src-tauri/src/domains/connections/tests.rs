use super::known_hosts::ServerKey;
use super::use_cases::ping;
use super::use_cases::trust_server::{self, Offers};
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
        Outcome::MissingSshFolder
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

fn presented(address: &str, seed: u8) -> Outcome {
    let mut key = vec![0, 0, 0, 11];
    key.extend(b"ssh-ed25519");
    key.extend([0, 0, 0, 32]);
    key.extend([seed; 32]);
    Outcome::UnknownHost(ServerKey::new(address.into(), &key).unwrap())
}

fn trust(home: &std::path::Path, offers: &Offers, outcome: &Outcome) -> Result<(), TrustError> {
    let Outcome::UnknownHost(server) = outcome else {
        panic!("{outcome:?}");
    };
    trust_server::execute(offers, home, &server.address, &server.fingerprint)
}

#[test]
fn trusts_only_the_last_key_a_server_presented() {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let known_hosts = root.join(".ssh/known_hosts");
    let offers = Offers::default();
    let (first, second) = (presented("example.com", 1), presented("example.com", 2));

    assert_eq!(trust(&root, &offers, &first), Err(TrustError::Expired));
    offers.remember(&first);
    offers.remember(&second);
    assert_eq!(trust(&root, &offers, &first), Err(TrustError::Expired));
    assert!(!known_hosts.exists());

    assert_eq!(trust(&root, &offers, &second), Ok(()));
    let mode = fs::metadata(&known_hosts).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);

    // Another view may still offer the key that was just trusted.
    let saved = fs::read(&known_hosts).unwrap();
    assert_eq!(trust(&root, &offers, &second), Ok(()));
    assert_eq!(fs::read(&known_hosts).unwrap(), saved);
}

#[test]
fn adds_a_server_without_touching_saved_entries() {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let known_hosts = root.join(".ssh/known_hosts");
    let offers = Offers::default();
    let (first, second) = (
        presented("example.com", 1),
        presented("[example.com]:2222", 2),
    );
    offers.remember(&first);
    trust(&root, &offers, &first).unwrap();
    // The last line may lack its newline when the file was edited by hand.
    let saved = fs::read_to_string(&known_hosts).unwrap();
    let saved = format!("# mine\n{}", saved.trim_end());
    fs::write(&known_hosts, &saved).unwrap();

    offers.remember(&second);
    trust(&root, &offers, &second).unwrap();
    let both = fs::read_to_string(&known_hosts).unwrap();
    assert!(both.starts_with(&format!("{saved}\n[example.com]:2222 ssh-ed25519 ")));
    assert_eq!(both.lines().count(), 3);

    offers.remember(&first);
    assert_eq!(trust(&root, &offers, &first), Ok(()));
    let changed = presented("example.com", 3);
    offers.remember(&changed);
    assert_eq!(trust(&root, &offers, &changed), Err(TrustError::Changed));
    assert_eq!(fs::read_to_string(&known_hosts).unwrap(), both);
}

#[test]
fn refuses_to_trust_when_known_hosts_cannot_rule_out_another_key() {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let known_hosts = root.join(".ssh/known_hosts");
    let offers = Offers::default();
    let server = presented("example.com", 1);
    offers.remember(&server);
    trust(&root, &offers, &server).unwrap();
    let saved = fs::read_to_string(&known_hosts).unwrap();

    let wildcard = saved.replace("example.com", "*.org");
    let marker = format!("@revoked {saved}");
    for (text, mode) in [(&wildcard, 0o600), (&marker, 0o600), (&saved, 0o666)] {
        fs::write(&known_hosts, text).unwrap();
        fs::set_permissions(&known_hosts, fs::Permissions::from_mode(mode)).unwrap();
        let server = presented("example.net", 1);
        offers.remember(&server);
        assert_eq!(trust(&root, &offers, &server), Err(TrustError::Failed));
        assert_eq!(&fs::read_to_string(&known_hosts).unwrap(), text);
    }
}

#[test]
fn writes_addresses_the_way_openssh_looks_them_up() {
    assert_eq!(known_hosts::address("Example.COM", 22), "example.com");
    assert_eq!(
        known_hosts::address("Example.COM", 2222),
        "[example.com]:2222"
    );
    let Outcome::UnknownHost(server) = presented("example.com", 1) else {
        unreachable!();
    };
    assert_eq!(server.algorithm, "ssh-ed25519");
    for address in ["a,b", "*.example.com", "a\tb", "#a", "@revoked", ""] {
        let key = [&[0, 0, 0, 7][..], b"ssh-rsa"].concat();
        assert!(ServerKey::new(address.into(), &key).is_none(), "{address}");
    }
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
