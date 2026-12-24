use super::*;
use std::fs;
use std::net::TcpListener;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

struct Server(Child);
impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn key(path: &Path) {
    let status = Command::new("ssh-keygen")
        .args(["-q", "-t", "ed25519", "-N", "", "-f"])
        .arg(path)
        .status()
        .unwrap();
    assert!(status.success());
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn authenticates_loopback_and_rejects_unknown_server_key() {
    let temporary = tempfile::tempdir().unwrap();
    let home = temporary.path().canonicalize().unwrap();
    let ssh = home.join(".ssh");
    fs::create_dir(&ssh).unwrap();
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
    let host_key = home.join("host_key");
    let client_key = ssh.join("client_key");
    let wrong_key = home.join("wrong_key");
    key(&host_key);
    key(&client_key);
    key(&wrong_key);
    let authorized = home.join("authorized_keys");
    fs::copy(client_key.with_extension("pub"), &authorized).unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = listener.local_addr().unwrap().port();
    drop(listener);
    let user = std::env::var("USER").unwrap();
    let config = home.join("sshd_config");
    fs::write(&config, format!("Port {port}\nListenAddress 127.0.0.1\nHostKey {}\nPidFile {}\nAuthorizedKeysFile {}\nStrictModes no\nUsePAM no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin yes\nMaxSessions 0\nDisableForwarding yes\nLogLevel ERROR\n", host_key.display(), home.join("sshd.pid").display(), authorized.display())).unwrap();
    let mut server = Server(
        Command::new("/usr/sbin/sshd")
            .args(["-D", "-e", "-f"])
            .arg(config)
            .stderr(Stdio::piped())
            .spawn()
            .unwrap(),
    );
    let deadline = Instant::now() + Duration::from_secs(3);
    loop {
        if std::net::TcpStream::connect(("127.0.0.1", port)).is_ok() {
            break;
        }
        if let Some(status) = server.0.try_wait().unwrap() {
            panic!("fixture sshd exited: {status}");
        }
        assert!(Instant::now() < deadline, "fixture sshd did not start");
        std::thread::sleep(Duration::from_millis(20));
    }
    fs::write(ssh.join("config"), format!("Host fixture\n HostName 127.0.0.1\n Port {port}\n User {user}\n IdentityFile ~/.ssh/client_key\n")).unwrap();
    let report = read::execute(&home);
    let public = fs::read_to_string(host_key.with_extension("pub")).unwrap();
    let known_hosts = ssh.join("known_hosts");
    fs::write(&known_hosts, format!("127.0.0.1 {public}")).unwrap();
    assert!(matches!(
        execute(&home, &report.revision, 0, None),
        Outcome::HostKey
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
    fs::copy(client_key.with_extension("pub"), &client_key).unwrap();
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
        Outcome::HostKey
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
