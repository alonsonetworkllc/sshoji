use super::fixture::{Loopback, key};
use super::use_cases::trust_server::{self, Offers};
use super::*;
use std::fs;
use std::net::TcpListener;
use std::os::unix::fs::PermissionsExt;
use std::process::Command;
use std::time::Duration;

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
    let entry = crate::domains::keys::probe::inspect(&target.key, String::new());
    assert_eq!(
        entry.status,
        crate::domains::keys::types::Status::Available,
        "{entry:?}"
    );
    let stalled = TcpListener::bind("127.0.0.1:0").unwrap();
    target.port = stalled.local_addr().unwrap().port();
    assert!(matches!(
        transport::session_with_timeout(&home, &target, Duration::from_millis(150)),
        Err(Outcome::Timeout)
    ));
    target.port = port;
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
    for (name, accepted) in [("sshui-no-such-user", false), (user.as_str(), true)] {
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
        let result = execute_draft(&home, &session);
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
        transport::session_with_timeout(&home, &target, Duration::from_secs(3)),
        Err(Outcome::HostKey)
    ));
    fs::set_permissions(&known_hosts, fs::Permissions::from_mode(0o600)).unwrap();
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o777)).unwrap();
    assert!(matches!(
        transport::session_with_timeout(&home, &target, Duration::from_secs(3)),
        Err(Outcome::HostKey)
    ));
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
    fs::set_permissions(&client_key, fs::Permissions::from_mode(0o644)).unwrap();
    assert!(matches!(
        transport::session_with_timeout(&home, &target, Duration::from_secs(3)),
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
        transport::session_with_timeout(&home, &target, Duration::from_secs(3)),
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
        let result = transport::session_with_timeout(&home, &target, Duration::from_secs(3));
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
        Outcome::ChangedHostKey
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
