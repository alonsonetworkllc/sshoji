use super::{
    types::ConnectError,
    use_cases::connect::{self, write},
};
use crate::domains::{
    hosts::{types::HostReport, use_cases::read},
    workspace::{
        types::{Action, Preferences, Terminal, WorkspaceError},
        use_cases::{organize, settings},
    },
};
use std::{
    fs::{self, File},
    os::unix::fs::PermissionsExt,
    path::Path,
    process::Command,
    time::{Duration, SystemTime},
};

fn mode(path: &Path) -> u32 {
    fs::metadata(path).unwrap().permissions().mode() & 0o777
}

#[test]
fn the_script_passes_any_alias_to_ssh_unchanged_and_deletes_itself() {
    let temp = tempfile::tempdir().unwrap();
    let ssh = temp.path().join("ssh");
    fs::write(&ssh, "#!/bin/sh\nprintf '%s\\n' \"$@\"\n").unwrap();
    fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
    let folder = temp.path().join("app data/connect");
    for alias in [
        "work",
        "it's",
        "'; touch pwned; '",
        "$(id) `id` \"$HOME\" \\",
        "-v",
    ] {
        let script = write(&folder, alias).unwrap();
        assert_eq!((mode(&folder), mode(&script)), (0o700, 0o700));
        let output = Command::new(&script)
            .current_dir(temp.path())
            .env("PATH", format!("{}:/usr/bin:/bin", temp.path().display()))
            .output()
            .unwrap();
        assert_eq!(
            String::from_utf8(output.stdout).unwrap(),
            format!("--\n{alias}\n")
        );
        assert!(!script.exists());
    }
    assert!(!temp.path().join("pwned").exists());
}

#[test]
fn removes_only_scripts_that_were_left_behind() {
    let temp = tempfile::tempdir().unwrap();
    let folder = temp.path().join("connect");
    let (old, recent) = (write(&folder, "a").unwrap(), write(&folder, "b").unwrap());
    let unrelated = folder.join("notes.txt");
    fs::write(&unrelated, "").unwrap();
    for path in [&old, &unrelated] {
        File::options()
            .write(true)
            .open(path)
            .unwrap()
            .set_modified(SystemTime::now() - Duration::from_secs(90))
            .unwrap();
    }
    write(&folder, "c").unwrap();
    assert!(!old.exists());
    assert!(recent.exists() && unrelated.exists());
}

fn config(home: &Path) -> HostReport {
    fs::create_dir_all(home.join(".ssh")).unwrap();
    fs::write(home.join(".ssh/config"), "Host work\n").unwrap();
    read::execute(home)
}

#[test]
fn records_a_connection_only_after_the_terminal_opens() {
    let temp = tempfile::tempdir().unwrap();
    let home = temp.path();
    let report = config(home);
    let last = || {
        let view = organize::execute(home, &report, Action::Read).unwrap();
        view.machines[0].last_connected
    };
    let id = organize::execute(home, &report, Action::Read)
        .unwrap()
        .machines[0]
        .id
        .clone();
    let never = |_, _: &Path| -> Result<(), ConnectError> { panic!("opened a terminal") };

    let result = connect::execute(home, &report, id.clone(), never);
    assert_eq!(result.err(), Some(ConnectError::NoTerminal));
    settings::save(
        home,
        &Preferences {
            terminal: Some(Terminal::Iterm),
            ..Preferences::default()
        },
    )
    .unwrap();
    let result = connect::execute(home, &report, "missing".into(), never);
    assert_eq!(result.err(), Some(WorkspaceError::Stale.into()));

    let result = connect::execute(home, &report, id.clone(), |_, _| {
        Err(ConnectError::TerminalMissing)
    });
    assert_eq!(result.err(), Some(ConnectError::TerminalMissing));
    assert_eq!(fs::read_dir(home.join("connect")).unwrap().count(), 0);
    assert_eq!(last(), None);

    let view = connect::execute(home, &report, id, |terminal, script| {
        assert_eq!(terminal, Terminal::Iterm);
        assert_eq!(
            fs::read_to_string(script).unwrap(),
            "#!/bin/sh\nrm -f -- \"$0\"\nexec ssh -- 'work'\n"
        );
        Ok(())
    })
    .unwrap();
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap()
        .as_secs() as i64;
    let connected = view.machines[0].last_connected.unwrap();
    assert!((now - 5..=now).contains(&connected));
    assert_eq!(last(), Some(connected));
}

#[test]
fn serializes_each_refusal_as_one_word() {
    for (error, expected) in [
        (ConnectError::NoTerminal, "noTerminal"),
        (ConnectError::TerminalMissing, "terminalMissing"),
        (WorkspaceError::Stale.into(), "stale"),
    ] {
        assert_eq!(serde_json::to_value(error).unwrap(), expected);
    }
}
