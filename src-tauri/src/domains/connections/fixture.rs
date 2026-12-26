use std::fs;
use std::net::TcpListener;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

/// A local sshd that accepts the only key in its own temporary home. SFTP starts in `remote`.
pub(crate) struct Loopback {
    pub home: PathBuf,
    pub remote: PathBuf,
    pub port: u16,
    pub user: String,
    server: Child,
    _temporary: tempfile::TempDir,
}

impl Loopback {
    pub fn start(sessions: u8) -> Self {
        let temporary = tempfile::tempdir().unwrap();
        let home = temporary.path().canonicalize().unwrap();
        let ssh = home.join(".ssh");
        let remote = home.join("remote");
        fs::create_dir(&remote).unwrap();
        fs::create_dir(&ssh).unwrap();
        fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
        let host_key = home.join("host_key");
        let client_key = ssh.join("client_key");
        key(&host_key);
        let other_host_key = home.join("other_host_key");
        assert!(
            Command::new("ssh-keygen")
                .args(["-q", "-t", "ecdsa", "-N", "", "-f"])
                .arg(&other_host_key)
                .status()
                .unwrap()
                .success()
        );
        key(&client_key);
        let authorized = home.join("authorized_keys");
        fs::copy(client_key.with_extension("pub"), &authorized).unwrap();
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        drop(listener);
        let user = std::env::var("USER").unwrap();
        let config = home.join("sshd_config");
        fs::write(&config, format!("Port {port}\nListenAddress 127.0.0.1\nHostKey {}\nHostKey {}\nPidFile {}\nAuthorizedKeysFile {}\nStrictModes no\nUsePAM no\nPasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin yes\nPermitUserRC no\nMaxSessions {sessions}\nSubsystem sftp internal-sftp -d {}\nAllowTcpForwarding local\nAllowAgentForwarding no\nAllowStreamLocalForwarding no\nLogLevel ERROR\n", host_key.display(), other_host_key.display(), home.join("sshd.pid").display(), authorized.display(), remote.display())).unwrap();
        let server = Command::new("/usr/sbin/sshd")
            .args(["-D", "-e", "-f"])
            .arg(config)
            .stderr(Stdio::null())
            .spawn()
            .unwrap();
        let mut fixture = Self {
            home,
            remote,
            port,
            user,
            server,
            _temporary: temporary,
        };
        // Written once sshd listens. A trial connection can succeed before that.
        let ready = fixture.home.join("sshd.pid");
        let deadline = Instant::now() + Duration::from_secs(10);
        while !ready.exists() {
            if let Some(status) = fixture.server.try_wait().unwrap() {
                panic!("fixture sshd exited: {status}");
            }
            assert!(Instant::now() < deadline, "fixture sshd did not start");
            std::thread::sleep(Duration::from_millis(20));
        }
        fs::write(ssh.join("config"), format!("Host fixture\n HostName 127.0.0.1\n Port {port}\n User {}\n IdentityFile ~/.ssh/client_key\n", fixture.user)).unwrap();
        let public = fs::read_to_string(host_key.with_extension("pub")).unwrap();
        fs::write(
            ssh.join("known_hosts"),
            format!("[127.0.0.1]:{port} {public}"),
        )
        .unwrap();
        fixture
    }

    /// Signals every process behind the open connections, not the listener.
    pub fn signal_sessions(&self, signal: &str) {
        let mut parents = vec![self.server.id().to_string()];
        while let Some(parent) = parents.pop() {
            let children = Command::new("pgrep")
                .args(["-P", &parent])
                .output()
                .unwrap();
            let children = String::from_utf8(children.stdout).unwrap();
            for child in children.lines() {
                parents.push(child.into());
            }
            if parent != self.server.id().to_string() {
                let _ = Command::new("kill").args([signal, &parent]).status();
            }
        }
    }
}

impl Drop for Loopback {
    fn drop(&mut self) {
        self.signal_sessions("-KILL");
        let _ = self.server.kill();
        let _ = self.server.wait();
    }
}

pub(super) fn key(path: &Path) {
    let status = Command::new("ssh-keygen")
        .args(["-q", "-t", "ed25519", "-N", "", "-f"])
        .arg(path)
        .status()
        .unwrap();
    assert!(status.success());
}
