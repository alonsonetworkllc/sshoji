use std::fs;
use std::io::Write;
use std::os::unix::fs::{MetadataExt, PermissionsExt, symlink};
use std::path::Path;
use std::process::{Command, Stdio};

use ssh_key::PublicKey;

use super::accounts::{Access, Account, parse};
use super::remote::{Mode, command, quote, result};
use super::{Failure, public};
use crate::domains::{hosts::use_cases::read, keys::probe};

const KEY: &str = "AAAAC3NzaC1lZDI1NTE5AAAAIJdD7y3aLq454yWBdwLWbieU1ebz9/cu7/QEXn9OIeZJ";
const OTHER: &str = "AAAAC3NzaC1lZDI1NTE5AAAAILM+rvN+ot98qgEN796jTiQfZfG1KaT0PtFDJ/XFSqti";

fn line(comment: &str) -> String {
    format!("ssh-ed25519 {KEY} {comment}").trim_end().into()
}

fn accounts(access: &str, own: &str, passwd: &str) -> Option<(Access, Vec<Account>)> {
    parse(format!("Welcome\nsshoji-accounts\n{own}\n{access}\n{passwd}").as_bytes())
}

const ANA: &str = "ana\n/home/ana\n/bin/bash";
const PASSWD: &str = "root:x:0:0:root:/root:/bin/bash\n\
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin\n\
sync:x:4:65534:sync:/bin:/bin/sync\n\
ana:x:1000:1000:Ana,,,:/home/ana:/bin/zsh\n\
bob:x:1001:1001::/srv/bob o'neil:\n";

#[test]
fn accounts_list_the_signed_in_user_first_and_tell_logins_from_system_users() {
    let (access, list) = accounts("sudo", ANA, PASSWD).unwrap();
    assert_eq!(access, Access::Sudo);
    let names: Vec<_> = list.iter().map(|a| (a.name.as_str(), a.login)).collect();
    assert_eq!(
        names,
        [
            ("ana", true),
            ("bob", true),
            ("daemon", false),
            ("root", true),
            ("sync", false)
        ]
    );
    assert!(list[0].current && list[1..].iter().all(|account| !account.current));
    assert_eq!(list[1].home, "/srv/bob o'neil");
    assert!(list.iter().all(|account| account.installable));
}

#[test]
fn without_root_or_sudo_only_the_signed_in_user_can_get_the_key() {
    let (access, list) = accounts("own", ANA, PASSWD).unwrap();
    assert_eq!(access, Access::Own);
    for account in list {
        assert_eq!(account.installable, account.current, "{}", account.name);
    }
    assert_eq!(accounts("root", ANA, PASSWD).unwrap().0, Access::Root);
}

#[test]
fn malformed_and_dangerous_account_lines_are_left_out() {
    let (_, list) = accounts(
        "root",
        ANA,
        "short:x:1\n-rf:x:1:1::/home/x:/bin/sh\nrel:x:1:1::home/x:/bin/sh\n\
up:x:1:1::/home/../etc:/bin/sh\ntab\t:x:1:1::/home/x:/bin/sh\n:x:1:1::/home/x:/bin/sh\n\
bad:x:one:1::/home/x:/bin/sh\n+::::::\n# comment\n\
bob:x:1:1::/home/bob:/bin/sh\nbob:x:2:2::/other:/bin/sh\n",
    )
    .unwrap();
    let homes: Vec<_> = list.iter().map(|account| account.home.as_str()).collect();
    assert_eq!(homes, ["/home/ana", "/home/bob"]);
}

#[test]
fn a_signed_in_user_missing_from_the_list_is_added_from_its_own_session() {
    let (_, list) = accounts("own", ANA, "").unwrap();
    assert_eq!((list.len(), list[0].name.as_str()), (1, "ana"));
    assert!(list[0].current && list[0].login && list[0].installable);
}

#[test]
fn output_that_is_not_ours_is_refused() {
    assert!(parse(b"This service allows sftp connections only.\n").is_none());
    assert!(accounts("maybe", ANA, PASSWD).is_none());
    assert!(accounts("own", "ana\nrelative\n/bin/sh", "").is_none());
}

#[test]
fn only_one_plain_public_key_line_is_accepted() {
    let described = |text: &str| public::describe(&probe::public_key(text)?);
    let key = described(&line("ana@laptop")).unwrap();
    assert_eq!(key.line, line("ana@laptop"));
    assert_eq!(
        (key.algorithm.as_str(), key.comment.as_str()),
        ("ssh-ed25519", "ana@laptop")
    );
    assert!(key.fingerprint.starts_with("SHA256:"));
    for text in [
        "",
        "not a key",
        &format!("{}\n{}", line("a"), line("b")),
        &format!("command=\"id\" {}", line("a")),
        &format!("ssh-rsa {KEY}"),
        &line("a\tb"),
        &line("a\rb"),
        &line(&"x".repeat(9000)),
    ] {
        assert!(described(text).is_none(), "{text:.80}");
    }
}

#[test]
fn a_comment_inside_a_key_cannot_add_a_second_line() {
    let mut key = PublicKey::from_openssh(&line("")).unwrap();
    key.set_comment("a\nssh-ed25519 AAAA");
    assert!(public::describe(&key).is_none());
}

#[test]
fn a_listed_private_key_gives_only_its_public_line() {
    let home = tempfile::tempdir().unwrap();
    let home = home.path().canonicalize().unwrap();
    let ssh = home.join(".ssh");
    fs::create_dir(&ssh).unwrap();
    for (name, secret) in [("open", ""), ("locked", "secret")] {
        let status = Command::new("ssh-keygen")
            .args(["-q", "-t", "ed25519", "-C", name, "-N", secret, "-f"])
            .arg(ssh.join(name))
            .status()
            .unwrap();
        assert!(status.success());
    }
    let find = |label: &str| public::find(&home, &read::execute(&home), &[], &[], label);
    for name in ["open", "locked"] {
        let saved = fs::read_to_string(ssh.join(format!("{name}.pub"))).unwrap();
        for label in [format!("~/.ssh/{name}"), format!("~/.ssh/{name}.pub")] {
            assert_eq!(find(&label).unwrap().line, saved.trim(), "{label}");
        }
    }
    fs::remove_file(ssh.join("locked.pub")).unwrap();
    assert_eq!(find("~/.ssh/locked").unwrap().comment, "");
    fs::write(home.join("elsewhere.pub"), line("x")).unwrap();
    assert!(find("~/elsewhere.pub").is_none());
    assert!(find("~/.ssh/missing").is_none());
}

#[test]
fn quoted_values_reach_a_command_unchanged() {
    for value in ["bob", "o'neil", "a b", "$(id)", "`id`", "a;b\"c", "*", ""] {
        let output = Command::new("sh")
            .arg("-c")
            .arg(format!("printf '[%s]' {}", quote(value)))
            .output()
            .unwrap();
        assert_eq!(
            String::from_utf8(output.stdout).unwrap(),
            format!("[{value}]")
        );
    }
}

/// Runs the script this Mac or Linux user would run on a server, always with a temporary home.
fn run(home: &Path, mode: Mode, key: &str) -> Result<(), Failure> {
    let account = Account {
        name: "me".into(),
        home: home.to_str().unwrap().into(),
        login: true,
        current: true,
        installable: true,
    };
    assert!(home.starts_with(std::env::temp_dir().canonicalize().unwrap()));
    let mut child = Command::new("sh")
        .arg("-c")
        .arg(command(Access::Own, &account, mode))
        .env("HOME", home)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let mut stdin = child.stdin.take().unwrap();
    let _ = writeln!(stdin, "{key}");
    drop(stdin);
    result(child.wait().unwrap().code().unwrap())
}

struct Home {
    path: std::path::PathBuf,
    _temporary: tempfile::TempDir,
}

fn home() -> Home {
    let temporary = tempfile::tempdir().unwrap();
    let path = temporary.path().canonicalize().unwrap().join("o'neil home");
    fs::create_dir(&path).unwrap();
    Home {
        path,
        _temporary: temporary,
    }
}

impl Home {
    fn with(contents: &str) -> Self {
        let home = home();
        fs::create_dir(home.path.join(".ssh")).unwrap();
        fs::write(home.file(), contents).unwrap();
        home
    }

    fn file(&self) -> std::path::PathBuf {
        self.path.join(".ssh/authorized_keys")
    }

    fn names(&self) -> Vec<String> {
        let mut names: Vec<_> = fs::read_dir(self.path.join(".ssh"))
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        names.sort();
        names
    }
}

fn mode(path: &Path) -> u32 {
    fs::metadata(path).unwrap().mode() & 0o777
}

#[test]
fn a_check_changes_nothing_and_an_install_creates_private_files() {
    let home = home();
    assert_eq!(run(&home.path, Mode::Check, &line("ana")), Ok(()));
    assert!(!home.path.join(".ssh").exists());
    assert_eq!(run(&home.path, Mode::Install, &line("a \\n b")), Ok(()));
    assert_eq!(mode(&home.path.join(".ssh")), 0o700);
    assert_eq!(mode(&home.file()), 0o600);
    assert_eq!(
        fs::read_to_string(home.file()).unwrap(),
        line("a \\n b") + "\n"
    );
    assert_eq!(home.names(), ["authorized_keys"]);
}

#[test]
fn a_read_only_file_gets_the_key_and_stays_read_only() {
    let home = Home::with("other key");
    fs::set_permissions(home.file(), fs::Permissions::from_mode(0o400)).unwrap();
    assert_eq!(run(&home.path, Mode::Check, &line("a")), Ok(()));
    assert_eq!(run(&home.path, Mode::Install, &line("a")), Ok(()));
    assert_eq!(
        fs::read_to_string(home.file()).unwrap(),
        format!("other key\n{}\n", line("a"))
    );
    assert_eq!(mode(&home.file()), 0o400);
    assert_eq!(home.names(), ["authorized_keys"]);
}

#[test]
fn existing_lines_and_mode_are_kept_when_the_last_newline_is_missing() {
    for (before, joint) in [("", ""), ("# mine  \n\nother key", "\n"), ("x\r\n", "")] {
        let home = Home::with(before);
        fs::set_permissions(home.file(), fs::Permissions::from_mode(0o644)).unwrap();
        assert_eq!(run(&home.path, Mode::Check, &line("a")), Ok(()));
        assert_eq!(fs::read_to_string(home.file()).unwrap(), before);
        assert_eq!(run(&home.path, Mode::Install, &line("a")), Ok(()));
        assert_eq!(
            fs::read_to_string(home.file()).unwrap(),
            format!("{before}{joint}{}\n", line("a"))
        );
        assert_eq!(mode(&home.file()), 0o644);
        assert_eq!(home.names(), ["authorized_keys"]);
    }
}

#[test]
fn the_same_key_is_found_under_another_comment_or_with_options() {
    for entry in [
        line(""),
        line("someone else"),
        format!("  from=\"10.0.0.1\",no-pty\tssh-ed25519\t{KEY}  x"),
        format!("{}\nssh-ed25519 {OTHER}", line("first")),
    ] {
        let home = Home::with(&entry);
        for mode in [Mode::Check, Mode::Install] {
            assert_eq!(
                run(&home.path, mode, &line("mine")),
                Err(Failure::Already),
                "{entry}"
            );
        }
        assert_eq!(fs::read_to_string(home.file()).unwrap(), entry);
    }
}

#[test]
fn a_comment_or_a_longer_key_is_not_the_same_key() {
    for entry in [
        format!("#{}", line("off")),
        format!("  # {}", line("off")),
        format!("ssh-ed25519 {OTHER} {KEY}"),
        format!("ssh-ed25519 {KEY}AAAA"),
    ] {
        let home = Home::with(&entry);
        assert_eq!(
            run(&home.path, Mode::Check, &line("mine")),
            Ok(()),
            "{entry}"
        );
    }
}

#[test]
fn links_and_unsafe_paths_are_refused_and_left_alone() {
    let refused = |home: &Home, expected: Failure| {
        assert_eq!(
            run(&home.path, Mode::Check, &line("a")).as_ref(),
            Err(&expected)
        );
        assert_eq!(run(&home.path, Mode::Install, &line("a")), Err(expected));
    };
    let linked_folder = home();
    let elsewhere = linked_folder.path.join("elsewhere");
    fs::create_dir(&elsewhere).unwrap();
    symlink(&elsewhere, linked_folder.path.join(".ssh")).unwrap();
    refused(&linked_folder, Failure::Linked);
    assert_eq!(fs::read_dir(&elsewhere).unwrap().count(), 0);

    let linked_file = home();
    fs::create_dir(linked_file.path.join(".ssh")).unwrap();
    symlink(linked_file.path.join("gone"), linked_file.file()).unwrap();
    refused(&linked_file, Failure::Linked);
    assert!(!linked_file.path.join("gone").exists());

    let hard_link = Home::with("x\n");
    fs::hard_link(hard_link.file(), hard_link.path.join("second")).unwrap();
    refused(&hard_link, Failure::Linked);

    let shared_folder = Home::with("x\n");
    let ssh = shared_folder.path.join(".ssh");
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o770)).unwrap();
    refused(&shared_folder, Failure::Unsafe);

    let shared_home = home();
    fs::set_permissions(&shared_home.path, fs::Permissions::from_mode(0o777)).unwrap();
    refused(&shared_home, Failure::Unsafe);

    let folder = home();
    fs::create_dir_all(folder.file()).unwrap();
    refused(&folder, Failure::Unsafe);

    let closed = Home::with("x\n");
    let ssh = closed.path.join(".ssh");
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o500)).unwrap();
    refused(&closed, Failure::Unwritable);
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();

    let missing = home();
    fs::remove_dir(&missing.path).unwrap();
    refused(&missing, Failure::NoHome);
}

#[test]
fn a_command_that_never_answered_is_not_a_success() {
    for status in [0, 1, 126, 127, 255] {
        assert_eq!(result(status), Err(Failure::Failed));
    }
}

#[test]
fn other_users_are_reached_through_root_with_every_value_quoted() {
    let account = Account {
        name: "bob; id".into(),
        home: "/home/$(id)".into(),
        login: true,
        current: false,
        installable: true,
    };
    let root = command(Access::Root, &account, Mode::Install);
    let sudo = command(Access::Sudo, &account, Mode::Install);
    assert_eq!(sudo, format!("sudo -n {root}"));
    assert!(root.ends_with(" 'install' 'bob; id' '/home/$(id)'"));
    let current = Account {
        current: true,
        ..account
    };
    assert!(!command(Access::Sudo, &current, Mode::Install).contains("sudo"));
}
