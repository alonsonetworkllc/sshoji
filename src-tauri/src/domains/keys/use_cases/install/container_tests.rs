use std::fs;
use std::io::Write;
use std::os::unix::fs::PermissionsExt;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use super::{Failure, Installs, Opened, Problem, Review, Target};
use crate::domains::{
    connections::{
        Outcome, fixture, planner, transport,
        use_cases::{
            replace_server_key,
            trust_server::Offers,
            unlock_key::{self, Passphrases},
        },
    },
    hosts::use_cases::read,
};

const ALPINE: &str = r#"FROM alpine:3.22
RUN apk add --no-cache openssh-server sudo
"#;

const UBUNTU: &str = r#"FROM ubuntu:24.04
RUN apt-get update -qq && apt-get install -yqq openssh-server sudo >/dev/null && mkdir -p /run/sshd
"#;

/// `plain` and `admin` sign in, only `admin` has sudo, and the others receive keys.
const USERS: &str = r##"RUN ssh-keygen -A >/dev/null \
 && for user in plain admin bob carol dave; do \
      echo "$user:x:$((n=${n:-2000}+1)):$n:$user:/home/$user:/bin/sh" >> /etc/passwd; \
      echo "$user:x:$n:" >> /etc/group; echo "$user:*:19000:0:99999:7:::" >> /etc/shadow; \
      mkdir -p /home/$user; chown $n:$n /home/$user; chmod 755 /home/$user; \
    done \
 && echo "svc:x:2100:2100:svc:/nonexistent:/sbin/nologin" >> /etc/passwd \
 && sed -i "s/^root:[^:]*:/root:*:/" /etc/shadow \
 && echo "admin ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/admin \
 && mkdir -m 700 /home/bob/.ssh && printf "# kept  \nno newline" > /home/bob/.ssh/authorized_keys \
 && chmod 640 /home/bob/.ssh/authorized_keys && chown -R bob:bob /home/bob/.ssh \
 && mkdir /root/target && ln -s /root/target /home/dave/.ssh \
 && printf '#!/bin/sh\nid -un >> /tmp/labels\n' > /usr/sbin/restorecon \
 && chmod 755 /usr/sbin/restorecon && touch /tmp/labels && chmod 666 /tmp/labels
CMD ["/usr/sbin/sshd", "-D", "-e", "-o", "PasswordAuthentication=no", "-o", "AllowTcpForwarding=yes"]
"##;

fn docker(arguments: &[&str]) -> String {
    let output = Command::new("docker").args(arguments).output().unwrap();
    assert!(
        output.status.success(),
        "docker {arguments:?}: {}",
        String::from_utf8_lossy(&output.stderr)
    );
    String::from_utf8(output.stdout).unwrap().trim().to_owned()
}

struct Server {
    name: String,
    home: PathBuf,
    _temporary: tempfile::TempDir,
}

impl Server {
    fn start(base: &str) -> Self {
        let name = format!("sshoji-install-{}", uuid::Uuid::new_v4());
        let mut build = Command::new("docker")
            .args(["build", "-q", "-t", &name, "-"])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .spawn()
            .unwrap();
        let mut stdin = build.stdin.take().unwrap();
        stdin
            .write_all(format!("{base}{USERS}").as_bytes())
            .unwrap();
        drop(stdin);
        assert!(build.wait().unwrap().success());

        let temporary = tempfile::tempdir().unwrap();
        let home = temporary.path().canonicalize().unwrap();
        let ssh = home.join(".ssh");
        fs::create_dir(&ssh).unwrap();
        fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
        for key in ["signin", "new"] {
            let made = Command::new("ssh-keygen")
                .args(["-q", "-t", "ed25519", "-C", key, "-N", "", "-f"])
                .arg(ssh.join(key))
                .status()
                .unwrap();
            assert!(made.success());
        }
        let server = Self {
            name,
            home,
            _temporary: temporary,
        };
        docker(&[
            "run",
            "-d",
            "--name",
            &server.name,
            "-p",
            "127.0.0.1::22",
            &server.name,
        ]);
        let public = fs::read_to_string(ssh.join("signin.pub")).unwrap();
        for (user, folder) in [
            ("root", "/root"),
            ("plain", "/home/plain"),
            ("admin", "/home/admin"),
        ] {
            server.shell(&format!(
                "mkdir -m 700 -p {folder}/.ssh && echo '{}' > {folder}/.ssh/authorized_keys \
                 && chown -R {user}:{user} {folder}/.ssh",
                public.trim()
            ));
        }
        let address = docker(&["port", &server.name, "22/tcp"]);
        let port = address.rsplit(':').next().unwrap();
        let hosts: String = [
            ("root", "signin"),
            ("plain", "signin"),
            ("admin", "signin"),
            ("plain", "new"),
            ("bob", "new"),
            ("carol", "new"),
        ]
        .iter()
        .map(|(user, key)| {
            format!(
                "Host {user}-{key}\n HostName 127.0.0.1\n Port {port}\n User {user}\n IdentityFile ~/.ssh/{key}\n"
            )
        })
        .collect();
        fs::write(ssh.join("config"), hosts).unwrap();
        let host_key = server.shell("cat /etc/ssh/ssh_host_ed25519_key.pub");
        fs::write(
            ssh.join("known_hosts"),
            format!("[127.0.0.1]:{port} {host_key}\n"),
        )
        .unwrap();
        let deadline = Instant::now() + Duration::from_secs(20);
        while !server.logs_in("root-signin") {
            assert!(Instant::now() < deadline, "sshd did not start");
            std::thread::sleep(Duration::from_millis(100));
        }
        server
    }

    fn shell(&self, script: &str) -> String {
        docker(&["exec", &self.name, "sh", "-c", script])
    }

    fn row(&self, alias: &str) -> (String, usize) {
        let report = read::execute(&self.home);
        let row = report
            .blocks
            .iter()
            .position(|block| block.aliases == [alias])
            .unwrap();
        (report.revision, row)
    }

    fn logs_in(&self, alias: &str) -> bool {
        let (revision, row) = self.row(alias);
        let report = read::execute(&self.home);
        let plan = planner::plan(&self.home, &report, &revision, row, None).unwrap();
        transport::authenticated_session(&self.home, &plan, &Passphrases::default()).is_ok()
    }

    fn open(&self, installs: &Installs, alias: &str) -> Result<Opened, Problem> {
        self.open_with(&Passphrases::default(), installs, alias)
    }

    fn open_with(
        &self,
        passphrases: &Passphrases,
        installs: &Installs,
        alias: &str,
    ) -> Result<Opened, Problem> {
        let (revision, row) = self.row(alias);
        let target = Target {
            revision,
            row,
            identity: None,
            key: "~/.ssh/new".into(),
        };
        installs.open(passphrases, &self.home, &target, &[], &[])
    }

    fn install(&self, alias: &str, user: &str) -> Result<Review, Failure> {
        let installs = Installs::default();
        let id = self.open(&installs, alias).unwrap().id;
        let review = installs.review(&id, user)?;
        if !review.installed {
            installs.execute(&id)?;
            assert_eq!(installs.execute(&id), Err(Failure::Expired));
        }
        Ok(review)
    }

    fn state(&self, home: &str) -> String {
        self.shell(&format!(
            "stat -c '%U %G %a' {home}/.ssh {home}/.ssh/authorized_keys && ls -A {home}/.ssh"
        ))
    }
}

impl Drop for Server {
    fn drop(&mut self) {
        for arguments in [["rm", "-f", &self.name], ["rmi", "-f", &self.name]] {
            let _ = Command::new("docker")
                .args(arguments)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
    }
}

fn installs_keys(base: &str) {
    let server = Server::start(base);
    let key = fs::read_to_string(server.home.join(".ssh/new.pub")).unwrap();

    let installs = Installs::default();
    let opened = server.open(&installs, "plain-signin").unwrap();
    let listed = |name: &str| opened.accounts.iter().find(|a| a.name == name).unwrap();
    assert_eq!(opened.accounts[0].name, "plain");
    assert!(listed("plain").current && listed("plain").installable);
    assert!(listed("bob").login && !listed("bob").installable);
    assert!(!listed("svc").login);
    assert_eq!(
        installs.review(&opened.id, "bob").unwrap_err(),
        Failure::NotAllowed
    );
    assert_eq!(installs.execute(&opened.id), Err(Failure::Expired));
    installs.close(&opened.id);
    assert_eq!(
        installs.review(&opened.id, "plain").unwrap_err(),
        Failure::Expired
    );

    assert!(!server.logs_in("plain-new"));
    server.shell("chmod 400 /home/plain/.ssh/authorized_keys");
    let review = server.install("plain-signin", "plain").unwrap();
    assert_eq!(review.file, "/home/plain/.ssh/authorized_keys");
    assert_eq!(
        (review.server.as_str(), review.comment.as_str()),
        ("plain-signin", "new")
    );
    assert!(!review.sudo && !review.installed);
    assert!(server.logs_in("plain-new"));
    assert!(server.logs_in("plain-signin"));
    assert_eq!(
        server.state("/home/plain"),
        "plain plain 700\nplain plain 400\nauthorized_keys"
    );

    let before = server.shell("cat /home/plain/.ssh/authorized_keys");
    assert!(server.install("plain-signin", "plain").unwrap().installed);
    assert_eq!(server.shell("cat /home/plain/.ssh/authorized_keys"), before);

    let review = server.install("admin-signin", "bob").unwrap();
    assert!(review.sudo && !review.installed);
    assert_eq!(
        server.shell("cat /home/bob/.ssh/authorized_keys"),
        format!("# kept  \nno newline\n{}", key.trim())
    );
    assert_eq!(
        server.state("/home/bob"),
        "bob bob 700\nbob bob 640\nauthorized_keys"
    );
    assert!(server.logs_in("bob-new"));

    assert!(!server.install("root-signin", "carol").unwrap().sudo);
    assert_eq!(
        server.state("/home/carol"),
        "carol carol 700\ncarol carol 600\nauthorized_keys"
    );
    assert!(server.logs_in("carol-new"));
    assert_eq!(server.shell("cat /tmp/labels"), "plain\nbob\ncarol");

    for alias in ["root-signin", "admin-signin"] {
        assert_eq!(server.install(alias, "dave").unwrap_err(), Failure::Linked);
        assert_eq!(server.install(alias, "svc").unwrap_err(), Failure::NoHome);
    }
    assert_eq!(server.shell("ls -A /root/target"), "");
}

#[test]
#[ignore = "requires Docker"]
fn installs_keys_on_a_small_linux_server() {
    installs_keys(ALPINE);
}

#[test]
#[ignore = "requires Docker"]
fn installs_keys_on_a_common_linux_server() {
    installs_keys(UBUNTU);
}

/// `su` is what remains for root on a server without runuser or sudo.
#[test]
#[ignore = "requires Docker"]
fn root_installs_a_key_without_sudo() {
    let server = Server::start(ALPINE);
    server.shell("rm -f $(command -v sudo) $(command -v runuser)");
    server.install("root-signin", "carol").unwrap();
    assert!(server.logs_in("carol-new"));
}

#[test]
#[ignore = "requires Docker and ssh-keygen"]
fn signs_in_through_a_jump_server_after_a_passphrase_and_a_replaced_server_key() {
    let server = Server::start(ALPINE);
    let ssh = server.home.join(".ssh");
    fs::copy(ssh.join("signin"), ssh.join("locked")).unwrap();
    fixture::lock(&ssh.join("locked"), "open sesame", "RFC4716");
    let append = |name: &str, text: &str| {
        let path = ssh.join(name);
        let before = fs::read_to_string(&path).unwrap();
        fs::write(path, before + text).unwrap();
    };
    append(
        "config",
        "Host inner\n HostName 127.0.0.1\n User plain\n IdentityFile ~/.ssh/locked\n ProxyJump root-signin\n",
    );
    let other = fs::read_to_string(ssh.join("new.pub")).unwrap();
    append("known_hosts", &format!("127.0.0.1 {other}"));

    let installs = Installs::default();
    let passphrases = Passphrases::default();
    let open = || server.open_with(&passphrases, &installs, "inner");

    let Err(Problem::Connection(Outcome::LockedIdentity(name))) = open() else {
        panic!("expected a passphrase question");
    };
    assert_eq!(name, "~/.ssh/locked");
    unlock_key::execute(&passphrases, &name, "open sesame".to_owned().into()).unwrap();

    let Err(Problem::Connection(outcome)) = open() else {
        panic!("expected a server key question");
    };
    let Outcome::ChangedHostKey(changed) = &outcome else {
        panic!("{outcome:?}");
    };
    let offers = Offers::default();
    offers.remember(&outcome);
    replace_server_key::execute(
        &offers,
        &server.home,
        &changed.server.address,
        &changed.server.fingerprint,
    )
    .unwrap();

    let opened = open().unwrap();
    let review = installs.review(&opened.id, "plain").unwrap();
    assert_eq!(review.address, "127.0.0.1");
    installs.execute(&opened.id).unwrap();
    assert!(server.logs_in("plain-new"));
}
