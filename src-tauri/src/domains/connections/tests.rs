use super::known_hosts::ServerKey;
use super::use_cases::ping;
use super::use_cases::replace_server_key;
use super::use_cases::trust_server::{self, Offers};
use super::use_cases::unlock_key::{self, Passphrases};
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
    assert_eq!(selected.target.host, "127.0.0.1");
    assert_eq!(selected.target.port, 2222);
    assert_eq!(selected.target.key, home.path().join(".ssh/two"));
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
    let target = plan(home.path(), &report, &revision, row, None)
        .unwrap()
        .target;
    assert_eq!(
        (target.host.as_str(), target.user.as_str(), target.port),
        ("127.0.0.1", "bob", 2222)
    );
    assert_eq!(target.key, home.path().join(".ssh/two"));
    assert_eq!(fs::read_to_string(&file).unwrap(), saved);

    // Clearing the user falls through to the inherited one, as it would after a save.
    let (report, row) =
        preview::draft(home.path(), &session(&revision, Some(1), "", "~/.ssh/two")).unwrap();
    let target = plan(home.path(), &report, &revision, row, None)
        .unwrap()
        .target;
    assert_eq!(target.user, "fallback");

    fs::write(&file, format!("{saved}\n")).unwrap();
    assert!(matches!(
        execute_draft(
            &Passphrases::default(),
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
        let target = plan(home.path(), &report, &revision, row, None)
            .unwrap()
            .target;
        assert_eq!(target.user, "bob");
        assert_eq!(config.exists(), exists);
    }
}

#[test]
fn explains_a_new_host_without_an_ssh_directory() {
    let home = tempfile::tempdir().unwrap();
    let revision = read::execute(home.path()).revision;
    assert!(matches!(
        execute_draft(
            &Passphrases::default(),
            home.path(),
            &session(&revision, None, "bob", "~/.ssh/id")
        ),
        Outcome::MissingSshFolder
    ));
    assert!(!home.path().join(".ssh").exists());
}

#[test]
fn plans_a_host_after_its_unsupported_directive_is_removed() {
    let home = fixture(
        "Host work\n HostName 127.0.0.1\n User alice\n IdentityFile ~/.ssh/one\n Ciphers aes128-ctr\n",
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
    let target = plan(home.path(), &drafted, &report.revision, row, None)
        .unwrap()
        .target;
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
            &Passphrases::default(),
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

fn review(text: &str, server: &Outcome) -> Outcome {
    let Outcome::UnknownHost(server) = server else {
        panic!("{server:?}");
    };
    let session = ssh2::Session::new().unwrap();
    let changed = known_hosts::changed(&session, text, server.clone()).unwrap();
    Outcome::ChangedHostKey(Box::new(changed))
}

fn replace(home: &std::path::Path, offers: &Offers, outcome: &Outcome) -> Result<(), TrustError> {
    let Outcome::ChangedHostKey(changed) = outcome else {
        panic!("{outcome:?}");
    };
    let server = &changed.server;
    replace_server_key::execute(offers, home, &server.address, &server.fingerprint)
}

fn line(server: &Outcome) -> String {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let offers = Offers::default();
    offers.remember(server);
    trust(&root, &offers, server).unwrap();
    fs::read_to_string(root.join(".ssh/known_hosts")).unwrap()
}

#[test]
fn replaces_only_the_reviewed_name_of_a_changed_server() {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let known_hosts = root.join(".ssh/known_hosts");
    let old = line(&presented("example.com", 1));
    let key = old.strip_prefix("example.com ").unwrap().trim_end();
    let rsa = "example.com ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAAAAQ==\n";
    let text = format!(
        "# mine\r\n\n\texample.org,example.com,10.0.0.1  {key} a comment\r\n{rsa}{old}example.net {key}"
    );
    fs::write(&known_hosts, &text).unwrap();
    fs::set_permissions(&known_hosts, fs::Permissions::from_mode(0o644)).unwrap();

    let offers = Offers::default();
    let new = presented("example.com", 2);
    let changed = review(&text, &new);
    assert_eq!(replace(&root, &offers, &changed), Err(TrustError::Expired));
    // An unknown server with the same key was never reviewed as a replacement.
    offers.remember(&new);
    assert_eq!(replace(&root, &offers, &changed), Err(TrustError::Expired));
    assert_eq!(fs::read_to_string(&known_hosts).unwrap(), text);

    offers.remember(&changed);
    assert_eq!(trust(&root, &offers, &new), Err(TrustError::Expired));
    assert_eq!(replace(&root, &offers, &changed), Ok(()));
    let expected = format!(
        "# mine\r\n\n\texample.org,10.0.0.1  {key} a comment\r\n{rsa}example.net {key}\n{}",
        line(&new)
    );
    assert_eq!(fs::read_to_string(&known_hosts).unwrap(), expected);
    let mode = fs::metadata(&known_hosts).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o644);
    assert_eq!(fs::read_dir(root.join(".ssh")).unwrap().count(), 2);

    assert_eq!(replace(&root, &offers, &changed), Ok(()));
    assert_eq!(fs::read_to_string(&known_hosts).unwrap(), expected);
}

#[test]
fn shows_every_key_a_replacement_removes() {
    let old = line(&presented("example.com", 1));
    let other = line(&presented("example.com", 3));
    let Outcome::ChangedHostKey(changed) =
        review(&format!("{old}{other}{old}"), &presented("example.com", 2))
    else {
        unreachable!();
    };
    assert_eq!(changed.saved.len(), 2);
    let shown = serde_json::to_value(Outcome::ChangedHostKey(changed)).unwrap();
    let shown = shown["changedHostKey"].as_object().unwrap();
    let names: Vec<_> = shown.keys().collect();
    assert_eq!(names, ["address", "algorithm", "fingerprint", "saved"]);
}

#[test]
fn refuses_a_replacement_when_known_hosts_differs_from_the_review() {
    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let known_hosts = root.join(".ssh/known_hosts");
    let old = line(&presented("example.com", 1));
    let other = line(&presented("example.com", 3));
    let offers = Offers::default();
    let changed = review(&old, &presented("example.com", 2));
    offers.remember(&changed);
    for (text, mode, expected) in [
        (String::new(), 0o600, TrustError::Changed),
        (other.clone(), 0o600, TrustError::Changed),
        (format!("{old}{other}"), 0o600, TrustError::Changed),
        (format!("{old}@revoked {old}"), 0o600, TrustError::Failed),
        (
            format!("{old}@cert-authority *.com {old}"),
            0o600,
            TrustError::Failed,
        ),
        (old.clone(), 0o666, TrustError::Failed),
        // Someone made it read-only on purpose.
        (old.clone(), 0o400, TrustError::Failed),
    ] {
        let _ = fs::remove_file(&known_hosts);
        fs::write(&known_hosts, &text).unwrap();
        fs::set_permissions(&known_hosts, fs::Permissions::from_mode(mode)).unwrap();
        assert_eq!(replace(&root, &offers, &changed), Err(expected), "{text}");
        assert_eq!(fs::read_to_string(&known_hosts).unwrap(), text);
        assert_eq!(fs::read_dir(root.join(".ssh")).unwrap().count(), 2);
    }
}

#[test]
fn hides_the_address_when_the_configuration_asks_for_it() {
    let Outcome::UnknownHost(mut server) = presented("example.com", 1) else {
        unreachable!();
    };
    server.hashed = true;
    let server = Outcome::UnknownHost(server);
    let saved = line(&server);
    assert!(saved.starts_with("|1|"), "{saved}");
    assert!(!saved.contains("example"));
    // Trusting looks the address up again, so the hash must still match it.
    let Outcome::ChangedHostKey(changed) = review(&saved, &presented("example.com", 2)) else {
        unreachable!();
    };
    assert_eq!(changed.saved.len(), 1);
}

#[test]
fn keeps_a_passphrase_only_for_a_key_that_asked_and_only_the_right_one() {
    use ssh_key::{Algorithm, LineEnding, PrivateKey, rand_core::OsRng};

    let home = fixture("Host work\n");
    let root = home.path().canonicalize().unwrap();
    let path = root.join(".ssh/id");
    let key = PrivateKey::random(&mut OsRng, Algorithm::Ed25519).unwrap();
    let locked = |passphrase: &str| {
        let key = key.encrypt(&mut OsRng, passphrase).unwrap();
        key.to_openssh(LineEnding::LF).unwrap()
    };
    let text = locked("first");
    fs::write(&path, &text).unwrap();
    let passphrases = Passphrases::default();
    let unlock = |passphrase: &str| {
        let passphrase = zeroize::Zeroizing::new(passphrase.to_owned());
        unlock_key::execute(&passphrases, "~/.ssh/id", passphrase)
    };
    let open = |text: &str| passphrases.open(&root, &path, text);

    assert_eq!(unlock("first"), Err(UnlockError::Expired));
    let asked = open(&text).unwrap_err();
    assert!(matches!(asked, Outcome::LockedIdentity(name) if name == "~/.ssh/id"));
    assert_eq!(unlock("second"), Err(UnlockError::Wrong));
    assert!(open(&text).is_err());
    assert_eq!(unlock("first"), Ok(()));
    let opened = PrivateKey::from_openssh(open(&text).unwrap().as_bytes()).unwrap();
    assert_eq!(opened.public_key().key_data(), key.public_key().key_data());

    // A new passphrase on the file makes the kept one useless.
    assert!(open(&locked("second")).is_err());
    assert!(open(&text).is_err());
}

#[test]
fn accepts_only_options_that_cannot_change_the_result() {
    let check = |option: &str| {
        let home = fixture(&format!(
            "Host work\n HostName 127.0.0.1\n User alice\n IdentityFile ~/.ssh/id\n {option}\n"
        ));
        let report = read::execute(home.path());
        plan(home.path(), &report, &report.revision, 0, None)
    };
    for option in [
        "IdentitiesOnly yes",
        "AddKeysToAgent confirm 1h",
        "UseKeychain yes",
        "IdentityAgent \"~/Library/agent.sock\"",
        "ForwardAgent yes",
        "LocalForward 8080 localhost:80",
        "Compression yes",
        "TCPKeepAlive no",
        "LogLevel DEBUG3",
        "ControlMaster auto",
        "ControlPath ~/.ssh/%C",
        "ControlPersist 10m",
        "ConnectTimeout 5",
        "SetEnv A=b C=d",
        "PermitLocalCommand no",
        "StrictHostKeyChecking ask",
        "StrictHostKeyChecking yes",
        "CanonicalizeHostname no",
        "PubkeyAuthentication yes",
        "PreferredAuthentications publickey,password",
        "ProxyCommand none",
        "ProxyJump none\n ProxyJump gate",
        "Compression yes\n Compression no",
        // OpenSSH only uses the first value.
        "StrictHostKeyChecking yes\n StrictHostKeyChecking no",
    ] {
        assert!(check(option).is_ok(), "{option}: {:?}", check(option));
    }
    for (option, expected) in [
        ("StrictHostKeyChecking no", "StrictHostKeyChecking"),
        ("stricthostkeychecking accept-new", "StrictHostKeyChecking"),
        ("UserKnownHostsFile /dev/null", "UserKnownHostsFile"),
        ("GlobalKnownHostsFile /secret", "GlobalKnownHostsFile"),
        ("HostKeyAlias secret", "HostKeyAlias"),
        ("HostKeyAlgorithms +ssh-rsa", "HostKeyAlgorithms"),
        ("Ciphers aes128-ctr", "Ciphers"),
        ("MACs hmac-sha1", "MACs"),
        ("KexAlgorithms secret", "KexAlgorithms"),
        (
            "PubkeyAcceptedAlgorithms +ssh-rsa",
            "PubkeyAcceptedAlgorithms",
        ),
        ("KnownHostsCommand /secret %H", "KnownHostsCommand"),
        ("RevokedHostKeys /secret", "RevokedHostKeys"),
        (
            "NoHostAuthenticationForLocalhost yes",
            "NoHostAuthenticationForLocalhost",
        ),
        ("VerifyHostKeyDNS yes", "VerifyHostKeyDNS"),
        ("CanonicalizeHostname yes", "CanonicalizeHostname"),
        ("LocalCommand secret", "LocalCommand"),
        ("PermitLocalCommand yes", "PermitLocalCommand"),
        ("RemoteCommand secret", "RemoteCommand"),
        ("CertificateFile ~/secret", "CertificateFile"),
        ("PubkeyAuthentication no", "PubkeyAuthentication"),
        (
            "PreferredAuthentications password",
            "PreferredAuthentications",
        ),
        ("BindAddress 10.0.0.1", "BindAddress"),
        ("ProxyCommand secret", "ProxyCommand"),
        ("ProxyCommand secret\n ProxyJump gate", "ProxyCommand"),
        ("ProxyJump secret%h", "ProxyJump"),
    ] {
        let outcome = check(option).unwrap_err();
        assert!(
            matches!(outcome, Outcome::UnsupportedDirective(name) if name == expected),
            "{option}: {outcome:?}"
        );
    }
    assert!(matches!(
        check("FutureOption yes").unwrap_err(),
        Outcome::UnsupportedOption
    ));
}

#[test]
fn honors_the_address_family_and_hashed_names() {
    let home = fixture(
        "Host work\n User alice\n IdentityFile ~/.ssh/id\n AddressFamily inet6\n HashKnownHosts yes\n",
    );
    let report = read::execute(home.path());
    let target = plan(home.path(), &report, &report.revision, 0, None)
        .unwrap()
        .target;
    assert!(!(target.accepts)(&"127.0.0.1:22".parse().unwrap()));
    assert!((target.accepts)(&"[::1]:22".parse().unwrap()));
    assert!(target.hash_known_hosts);
}

const JUMPS: &str = "Host work
 User alice
 IdentityFile ~/.ssh/id
 ProxyJump PLACE
Host outer
 HostName 10.0.0.1
 User gate
 Port 2201
 IdentityFile ~/.ssh/outer
Host first
 User gate
 IdentityFile ~/.ssh/first
 ProxyJump outer
Host second
 User gate
 IdentityFile ~/.ssh/second
 ProxyJump ignored
Host bare
 User gate
Host refused
 User gate
 IdentityFile ~/.ssh/id
 Ciphers secret
Host loop
 User gate
 IdentityFile ~/.ssh/id
 ProxyJump work
Host hooked
 User gate
 IdentityFile ~/.ssh/id
 ProxyCommand secret
";

#[test]
fn plans_each_jump_server_with_its_own_configuration() {
    let home = fixture(&JUMPS.replace("PLACE", "first,ssh://bob@second:2222"));
    let report = read::execute(home.path());
    let route = plan(home.path(), &report, &report.revision, 0, None).unwrap();
    let jumps: Vec<_> = route
        .jumps
        .iter()
        .map(|jump| {
            let key = jump.key.file_name().unwrap().to_str().unwrap();
            (jump.user.as_str(), jump.host.as_str(), jump.port, key)
        })
        .collect();
    assert_eq!(
        jumps,
        [
            ("gate", "10.0.0.1", 2201, "outer"),
            ("gate", "first", 22, "first"),
            // Reached from `first`, so its own ProxyJump does not apply.
            ("bob", "second", 2222, "second"),
        ]
    );
    assert_eq!(route.target.host, "work");
}

#[test]
fn names_the_jump_server_that_cannot_be_used() {
    for (jump, expected) in [
        (
            "bob@example.com:2222",
            r#"{"jump":{"server":"bob@example.com:2222","problem":"missingIdentity"}}"#,
        ),
        (
            "bare",
            r#"{"jump":{"server":"bare","problem":"missingIdentity"}}"#,
        ),
        (
            "example.com",
            r#"{"jump":{"server":"example.com","problem":"missingUser"}}"#,
        ),
        (
            "first,refused",
            r#"{"jump":{"server":"refused","problem":{"unsupportedDirective":"Ciphers"}}}"#,
        ),
        (
            "hooked",
            r#"{"jump":{"server":"hooked","problem":{"unsupportedDirective":"ProxyCommand"}}}"#,
        ),
        ("loop", r#""jumpLoop""#),
        ("second,second", r#""jumpLoop""#),
        ("first,", r#"{"unsupportedDirective":"ProxyJump"}"#),
        ("first:0", r#"{"unsupportedDirective":"ProxyJump"}"#),
        ("[::1", r#"{"unsupportedDirective":"ProxyJump"}"#),
    ] {
        let home = fixture(&JUMPS.replace("PLACE", jump));
        let report = read::execute(home.path());
        let outcome = plan(home.path(), &report, &report.revision, 0, None).unwrap_err();
        assert_eq!(serde_json::to_string(&outcome).unwrap(), expected, "{jump}");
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
