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
