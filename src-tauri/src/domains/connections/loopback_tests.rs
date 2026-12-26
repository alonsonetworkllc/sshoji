use super::fixture::{Loopback, key, lock};
use super::use_cases::replace_server_key;
use super::use_cases::trust_server::{self, Offers};
use super::use_cases::unlock_key::{self, Passphrases};
use super::*;
use std::fs;
use std::net::TcpListener;
use std::os::unix::fs::PermissionsExt;
use std::process::Command;
use std::time::Duration;
use zeroize::Zeroizing;

fn execute(home: &std::path::Path, revision: &str, row: usize, path: Option<&str>) -> Outcome {
    super::execute(&Passphrases::default(), home, revision, row, path)
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn authenticates_loopback_and_rejects_unknown_server_key() {
    // The test must not open a channel, so the server allows none.
    let server = Loopback::start(0);
    let (home, user, port) = (server.home.clone(), server.user.clone(), server.port);
    let ssh = home.join(".ssh");
    let host_key = home.join("host_key");
    let client_key = ssh.join("client_key");
    let wrong_key = home.join("wrong_key");
    key(&wrong_key);
    let authorized = home.join("authorized_keys");
    let report = read::execute(&home);
    let public = fs::read_to_string(host_key.with_extension("pub")).unwrap();
    let known_hosts = ssh.join("known_hosts");
    fs::write(&known_hosts, format!("127.0.0.1 {public}")).unwrap();
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::UnknownHost(_)
    ));
    fs::remove_file(&known_hosts).unwrap();
    std::os::unix::fs::symlink(host_key.with_extension("pub"), &known_hosts).unwrap();
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::HostKey
    ));
    fs::remove_file(&known_hosts).unwrap();
    assert!(
        Command::new("mkfifo")
            .arg(&known_hosts)
            .status()
            .unwrap()
            .success()
    );
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::HostKey
    ));
    fs::remove_file(&known_hosts).unwrap();
    fs::write(
        ssh.join("known_hosts"),
        format!("[127.0.0.1]:{port} {public}"),
    )
    .unwrap();
    let mut target = plan(&home, &report, &report.revision, 0, None).unwrap();
    let entry = crate::domains::keys::probe::inspect(&target.target.key, String::new());
    assert_eq!(
        entry.status,
        crate::domains::keys::types::Status::Available,
        "{entry:?}"
    );
    let stalled = TcpListener::bind("127.0.0.1:0").unwrap();
    target.target.port = stalled.local_addr().unwrap().port();
    assert!(matches!(
        transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_millis(150)
        ),
        Err(Outcome::Timeout)
    ));
    target.target.port = port;
    let result = execute(&home, &report.revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");

    // Go programs such as Pulumi wrap the same key at 64 characters instead of 70.
    let original = fs::read_to_string(&client_key).unwrap();
    let lines: Vec<_> = original.lines().collect();
    let mut narrow = format!("{}\n", lines[0]);
    for line in lines[1..lines.len() - 1].concat().as_bytes().chunks(64) {
        narrow += std::str::from_utf8(line).unwrap();
        narrow += "\n";
    }
    narrow += &format!("{}\n", lines[lines.len() - 1]);
    assert_ne!(narrow, original);
    fs::write(&client_key, narrow).unwrap();
    let result = execute(&home, &report.revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");

    let saved = fs::read_to_string(ssh.join("config")).unwrap();
    for (name, accepted) in [("sshoji-no-such-user", false), (user.as_str(), true)] {
        let draft = HostDraft {
            alias: "renamed".into(),
            destination: "127.0.0.1".into(),
            user: name.into(),
            port: port.to_string(),
            identities: vec!["~/.ssh/client_key".into()],
        };
        let session = BlockSession {
            revision: report.revision.clone(),
            row: Some(0),
            text: None,
            draft: Some(draft),
        };
        let result = execute_draft(&Passphrases::default(), &home, &session);
        assert_eq!(matches!(result, Outcome::Success), accepted, "{result:?}");
    }
    assert_eq!(fs::read_to_string(ssh.join("config")).unwrap(), saved);

    for marker in ["@revoked", "@cert-authority", "@unknown"] {
        fs::write(
            &known_hosts,
            format!("[127.0.0.1]:{port} {public}{marker} [127.0.0.1]:{port} {public}"),
        )
        .unwrap();
        assert!(
            matches!(execute(&home, &report.revision, 0, None), Outcome::HostKey),
            "marker {marker}"
        );
    }
    fs::write(&known_hosts, format!("[127.0.0.1]:{port} {public}")).unwrap();
    fs::set_permissions(&known_hosts, fs::Permissions::from_mode(0o666)).unwrap();
    assert!(matches!(
        transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_secs(3)
        ),
        Err(Outcome::HostKey)
    ));
    fs::set_permissions(&known_hosts, fs::Permissions::from_mode(0o600)).unwrap();
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o777)).unwrap();
    assert!(matches!(
        transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_secs(3)
        ),
        Err(Outcome::HostKey)
    ));
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
    fs::set_permissions(&client_key, fs::Permissions::from_mode(0o644)).unwrap();
    assert!(matches!(
        transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_secs(3)
        ),
        Err(Outcome::IdentityUnprotected)
    ));
    fs::set_permissions(&client_key, fs::Permissions::from_mode(0o600)).unwrap();
    let private = fs::read(&client_key).unwrap();
    // fs::copy would also copy the public file's open mode.
    fs::write(
        &client_key,
        fs::read(client_key.with_extension("pub")).unwrap(),
    )
    .unwrap();
    assert!(matches!(
        transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_secs(3)
        ),
        Err(Outcome::IdentityUnsupported)
    ));
    fs::write(&client_key, private).unwrap();
    fs::set_permissions(&client_key, fs::Permissions::from_mode(0o600)).unwrap();

    #[cfg(target_os = "macos")]
    for (path, grant, expected_key) in [
        (&client_key, "everyone allow read", true),
        (&known_hosts, "everyone allow read", false),
        (&ssh, "everyone allow list", false),
    ] {
        assert!(
            Command::new("chmod")
                .args(["+a", grant])
                .arg(path)
                .status()
                .unwrap()
                .success()
        );
        let result = transport::session_with_timeout(
            &home,
            &target,
            &Passphrases::default(),
            Duration::from_secs(3),
        );
        assert!(
            if expected_key {
                matches!(result, Err(Outcome::IdentityUnprotected))
            } else {
                matches!(result, Err(Outcome::HostKey))
            },
            "ACL on {}",
            path.display()
        );
        assert!(
            Command::new("chmod")
                .arg("-N")
                .arg(path)
                .status()
                .unwrap()
                .success()
        );
    }

    assert!(
        Command::new("ssh-keygen")
            .args(["-q", "-H", "-f"])
            .arg(&known_hosts)
            .status()
            .unwrap()
            .success()
    );
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::Success
    ));
    let wrong = fs::read_to_string(wrong_key.with_extension("pub")).unwrap();
    fs::write(
        ssh.join("known_hosts"),
        format!("[127.0.0.1]:{port} {wrong}"),
    )
    .unwrap();
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::ChangedHostKey(_)
    ));
    fs::write(
        ssh.join("known_hosts"),
        format!("[127.0.0.1]:{port} {public}"),
    )
    .unwrap();
    fs::copy(wrong_key.with_extension("pub"), &authorized).unwrap();
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::Authentication
    ));
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn trusts_the_key_an_unknown_server_presented() {
    let server = Loopback::start(0);
    let known_hosts = server.home.join(".ssh/known_hosts");
    let address = format!("[127.0.0.1]:{}", server.port);
    let revision = read::execute(&server.home).revision;
    fs::remove_file(&known_hosts).unwrap();

    let offers = Offers::default();
    let outcome = execute(&server.home, &revision, 0, None);
    offers.remember(&outcome);
    let Outcome::UnknownHost(offer) = outcome else {
        panic!("{outcome:?}");
    };
    assert_eq!(offer.address, address);
    let listed = Command::new("ssh-keygen")
        .arg("-lf")
        .arg(server.home.join("host_key.pub"))
        .output()
        .unwrap();
    let listed = String::from_utf8(listed.stdout).unwrap();
    assert!(
        listed.contains(&format!(" {} ", offer.fingerprint)),
        "{listed}"
    );
    assert!(!known_hosts.exists());

    trust_server::execute(&offers, &server.home, &address, &offer.fingerprint).unwrap();
    let result = execute(&server.home, &revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");
    // OpenSSH must find the entry too.
    assert!(
        Command::new("ssh-keygen")
            .args(["-F", &address, "-f"])
            .arg(&known_hosts)
            .status()
            .unwrap()
            .success()
    );
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn asks_the_server_for_the_key_type_already_saved() {
    let server = Loopback::start(0);
    let known_hosts = server.home.join(".ssh/known_hosts");
    let address = format!("[127.0.0.1]:{}", server.port);
    let revision = read::execute(&server.home).revision;
    let saved = fs::read_to_string(server.home.join("other_host_key.pub")).unwrap();
    fs::write(&known_hosts, format!("{address} {saved}")).unwrap();
    let result = execute(&server.home, &revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");

    assert!(
        Command::new("ssh-keygen")
            .args(["-q", "-H", "-f"])
            .arg(&known_hosts)
            .status()
            .unwrap()
            .success()
    );
    let result = execute(&server.home, &revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");
}

fn unlock(passphrases: &Passphrases, path: &str, passphrase: &str) -> Result<(), UnlockError> {
    unlock_key::execute(passphrases, path, Zeroizing::new(passphrase.into()))
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn connects_through_two_jump_servers() {
    let server = Loopback::start(0);
    let (gate, middle) = (Loopback::start(0), Loopback::start(0));
    server.jump_through(&[("gate", &gate), ("middle", &middle)]);
    let home = &server.home;
    let report = read::execute(home);
    let revision = &report.revision;
    let target = plan(home, &report, revision, 0, None).unwrap();
    let connection =
        transport::authenticated_session(home, &target, &Passphrases::default()).unwrap();
    assert_eq!(
        connection.machine,
        format!(
            "127.0.0.1:{}>[127.0.0.1]:{}>[127.0.0.1]:{}",
            gate.port, middle.port, server.port
        )
    );
    drop(connection);
    let session = BlockSession {
        revision: revision.clone(),
        row: Some(0),
        text: None,
        draft: Some(HostDraft {
            alias: "fixture".into(),
            destination: "127.0.0.1".into(),
            user: server.user.clone(),
            port: server.port.to_string(),
            identities: vec!["~/.ssh/client_key".into()],
        }),
    };
    let result = execute_draft(&Passphrases::default(), home, &session);
    assert!(matches!(result, Outcome::Success), "{result:?}");

    // A jump server nobody trusted yet is offered under its own address, not the target's.
    let known_hosts = home.join(".ssh/known_hosts");
    let address = format!("[127.0.0.1]:{}", middle.port);
    let saved = fs::read_to_string(&known_hosts).unwrap();
    let others: Vec<_> = saved.lines().filter(|l| !l.starts_with(&address)).collect();
    fs::write(&known_hosts, others.join("\n")).unwrap();
    let offers = Offers::default();
    let outcome = execute(home, revision, 0, None);
    offers.remember(&outcome);
    let Outcome::UnknownHost(offer) = outcome else {
        panic!("{outcome:?}");
    };
    assert_eq!(offer.address, address);
    trust_server::execute(&offers, home, &address, &offer.fingerprint).unwrap();
    let result = execute(home, revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");

    // The key of one jump server says nothing about another one.
    fs::copy(home.join(".ssh/gate"), home.join(".ssh/middle")).unwrap();
    let result = execute(home, revision, 0, None);
    assert!(
        matches!(&result, Outcome::Jump { server, problem }
            if server == "middle" && matches!(**problem, Outcome::Authentication)),
        "{result:?}"
    );
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn names_the_jump_server_that_cannot_continue() {
    let server = Loopback::start(0);
    let gate = Loopback::start_with(0, "AllowTcpForwarding no\n");
    server.jump_through(&[("gate", &gate)]);
    let revision = read::execute(&server.home).revision;
    let result = execute(&server.home, &revision, 0, None);
    assert!(
        matches!(&result, Outcome::Jump { server, problem }
            if server == "gate" && matches!(**problem, Outcome::ForwardingDenied)),
        "{result:?}"
    );

    let server = Loopback::start(0);
    let gate = Loopback::start(0);
    server.jump_through(&[("gate", &gate)]);
    let config = server.home.join(".ssh/config");
    let closed = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = closed.local_addr().unwrap().port();
    drop(closed);
    let text = fs::read_to_string(&config).unwrap();
    let text = text.replace(
        &format!("Port {}\n", server.port),
        &format!("Port {port}\n"),
    );
    fs::write(&config, text).unwrap();
    let revision = read::execute(&server.home).revision;
    let result = execute(&server.home, &revision, 0, None);
    assert!(matches!(result, Outcome::Unreachable), "{result:?}");
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn asks_for_a_passphrase_once_and_keeps_only_the_right_one() {
    let server = Loopback::start(0);
    let home = &server.home;
    let keys = home.join(".ssh");
    let mut authorized = fs::read_to_string(home.join("authorized_keys")).unwrap();
    for (name, kind, format) in [("pem", "rsa", "PEM"), ("pkcs8", "ecdsa", "PKCS8")] {
        let path = keys.join(name);
        assert!(
            Command::new("ssh-keygen")
                .args(["-q", "-t", kind, "-N", "", "-f"])
                .arg(&path)
                .status()
                .unwrap()
                .success()
        );
        authorized.push_str(&fs::read_to_string(path.with_extension("pub")).unwrap());
        lock(&path, "right words", format);
    }
    fs::write(home.join("authorized_keys"), authorized).unwrap();
    lock(&keys.join("client_key"), "right words", "RFC4716");
    let config = keys.join("config");
    let text = fs::read_to_string(&config).unwrap()
        + " IdentityFile ~/.ssh/pem\n IdentityFile ~/.ssh/pkcs8\n";
    fs::write(&config, text).unwrap();
    let revision = read::execute(home).revision;

    let passphrases = Passphrases::default();
    for path in ["~/.ssh/client_key", "~/.ssh/pem", "~/.ssh/pkcs8"] {
        let test = || super::execute(&passphrases, home, &revision, 0, Some(path));
        assert_eq!(
            unlock(&passphrases, path, "right words"),
            Err(UnlockError::Expired)
        );
        for _ in 0..2 {
            let result = test();
            assert!(
                matches!(&result, Outcome::LockedIdentity(key) if key == path),
                "{result:?}"
            );
            assert_eq!(unlock(&passphrases, path, "wrong"), Err(UnlockError::Wrong));
        }
        assert_eq!(unlock(&passphrases, path, "right words"), Ok(()));
        for _ in 0..2 {
            let result = test();
            assert!(matches!(result, Outcome::Success), "{path}: {result:?}");
        }
    }
    passphrases.clear();
    let result = super::execute(&passphrases, home, &revision, 0, Some("~/.ssh/pem"));
    assert!(matches!(result, Outcome::LockedIdentity(_)), "{result:?}");
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn replaces_a_changed_key_after_a_review() {
    let server = Loopback::start(0);
    let home = &server.home;
    let known_hosts = home.join(".ssh/known_hosts");
    let address = format!("[127.0.0.1]:{}", server.port);
    let revision = read::execute(home).revision;
    let current = fs::read_to_string(home.join("host_key.pub")).unwrap();
    let old = home.join("old_key");
    key(&old);
    let old = fs::read_to_string(old.with_extension("pub")).unwrap();
    let hash = |text: &str| {
        fs::write(&known_hosts, text).unwrap();
        let status = Command::new("ssh-keygen")
            .args(["-q", "-H", "-f"])
            .arg(&known_hosts)
            .status()
            .unwrap();
        assert!(status.success());
        fs::read_to_string(&known_hosts).unwrap()
    };
    let other = hash(&format!("other.example {old}"));
    let hashed = hash(&format!("{address} {old}"));
    // Tabs, comments, carriage returns and a missing last newline must all survive.
    let kept = format!("# mine\r\n\n{other}  web.example\t{}", old.trim_end());
    let text = kept.replace("web.example", &format!("web.example,{address}"));
    let text = text.replacen('\n', &format!("\n{hashed}"), 1);
    fs::write(&known_hosts, &text).unwrap();

    let offers = Offers::default();
    let outcome = execute(home, &revision, 0, None);
    offers.remember(&outcome);
    let Outcome::ChangedHostKey(changed) = outcome else {
        panic!("{outcome:?}");
    };
    assert_eq!(changed.server.address, address);
    assert_eq!(changed.saved.len(), 1);
    assert_eq!(fs::read_to_string(&known_hosts).unwrap(), text);
    let fingerprint = &changed.server.fingerprint;
    assert_eq!(
        trust_server::execute(&offers, home, &address, fingerprint),
        Err(TrustError::Expired)
    );
    replace_server_key::execute(&offers, home, &address, fingerprint).unwrap();

    let replaced = fs::read_to_string(&known_hosts).unwrap();
    let added = replaced.strip_prefix(&format!("{kept}\n")).unwrap();
    // The old entry was hashed, so the new one does not show the address either.
    assert!(added.starts_with("|1|"), "{added}");
    let key: Vec<_> = current.split_whitespace().take(2).collect();
    assert!(added.ends_with(&format!(" {}\n", key.join(" "))), "{added}");
    let found = Command::new("ssh-keygen")
        .args(["-F", &address, "-f"])
        .arg(&known_hosts)
        .output()
        .unwrap();
    assert!(String::from_utf8(found.stdout).unwrap().contains(key[1]));
    let result = execute(home, &revision, 0, None);
    assert!(matches!(result, Outcome::Success), "{result:?}");
}
