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
        let script = write(&folder, alias, None).unwrap();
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

#[cfg(target_os = "linux")]
fn program(path: &Path, text: &str) {
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, format!("#!/bin/sh\n{text}\n")).unwrap();
    fs::set_permissions(path, fs::Permissions::from_mode(0o700)).unwrap();
}

/// Linux terminals close with their command, which would hide why ssh could not connect.
#[cfg(target_os = "linux")]
#[test]
fn the_script_waits_after_a_failed_connection_only() {
    use std::{io::Write, process::Stdio};

    let temp = tempfile::tempdir().unwrap();
    let english = "\nPress Enter to close this window. ";
    let spanish = "\nPresiona Entrar para cerrar esta ventana. ";
    for (code, chosen, language, expected) in [
        (0, None, "en_US.UTF-8", ""),
        (1, None, "en_US.UTF-8", ""),
        (255, None, "en_US.UTF-8", english),
        (255, None, "es_MX.UTF-8", spanish),
        (255, Some("es"), "en_US.UTF-8", spanish),
        (255, Some("en"), "es_MX.UTF-8", english),
    ] {
        program(&temp.path().join("ssh"), &format!("exit {code}"));
        let mut child = Command::new(write(&temp.path().join("connect"), "work", chosen).unwrap())
            .env("PATH", format!("{}:/usr/bin:/bin", temp.path().display()))
            .env("LC_ALL", language)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        std::thread::sleep(Duration::from_millis(300));
        assert_eq!(child.try_wait().unwrap().is_none(), !expected.is_empty());
        let _ = child.stdin.take().unwrap().write_all(b"\n");
        let output = child.wait_with_output().unwrap();
        assert_eq!(String::from_utf8(output.stdout).unwrap(), expected);
    }
}

#[cfg(target_os = "linux")]
#[test]
fn finds_and_starts_the_terminals_on_the_path() {
    use super::launcher::linux::{installed_in, open_in};
    use std::env::join_paths;

    let temp = tempfile::tempdir().unwrap();
    let folders = ["first", "second"].map(|name| temp.path().join(name));
    let path = join_paths(&folders).unwrap();
    let script = temp.path().join("a script");
    assert_eq!(installed_in(&path), []);

    let known: [(Terminal, &str, &[&str]); 10] = [
        (Terminal::System, "x-terminal-emulator", &["-e"]),
        (Terminal::GnomeTerminal, "gnome-terminal", &["--"]),
        (Terminal::GnomeConsole, "kgx", &["--"]),
        (Terminal::Ptyxis, "ptyxis", &["--"]),
        (Terminal::Konsole, "konsole", &["-e"]),
        (Terminal::Ghostty, "ghostty", &["-e"]),
        (Terminal::Kitty, "kitty", &["--"]),
        (Terminal::Alacritty, "alacritty", &["-e"]),
        (Terminal::Wezterm, "wezterm", &["start", "--"]),
        (Terminal::Xterm, "xterm", &["-e"]),
    ];
    let arguments = temp.path().join("arguments");
    for (terminal, name, before) in known {
        assert_eq!(
            open_in(&path, terminal, &script),
            Err(ConnectError::TerminalMissing)
        );
        program(
            &folders[1].join(name),
            &format!("printf '%s\\n' \"$@\" > '{}'", arguments.display()),
        );
        open_in(&path, terminal, &script).unwrap();
        let mut wanted = before.join("\n");
        wanted.push_str(&format!("\n{}\n", script.display()));
        assert_eq!(fs::read_to_string(&arguments).unwrap(), wanted);
    }
    assert_eq!(installed_in(&path), known.map(|(terminal, ..)| terminal));

    // Not a program: a folder, and a file that cannot run.
    fs::remove_file(folders[1].join("kitty")).unwrap();
    fs::create_dir(folders[1].join("kitty")).unwrap();
    fs::set_permissions(folders[1].join("xterm"), fs::Permissions::from_mode(0o600)).unwrap();
    let installed = installed_in(&path);
    assert!(!installed.contains(&Terminal::Kitty) && !installed.contains(&Terminal::Xterm));
}

#[cfg(target_os = "linux")]
#[test]
fn a_terminal_that_ends_with_an_error_did_not_open() {
    use super::launcher::linux::open_in;

    let temp = tempfile::tempdir().unwrap();
    let konsole = temp.path().join("konsole");
    let open = || open_in(temp.path().as_os_str(), Terminal::Konsole, Path::new("/s"));
    program(&konsole, "exit 1");
    assert_eq!(open(), Err(WorkspaceError::Failed.into()));
    // This one stays until the user closes its window, so nothing may wait for it.
    program(&konsole, "exec sleep 5");
    let started = std::time::Instant::now();
    open().unwrap();
    assert!(started.elapsed() < Duration::from_secs(4));
}

#[test]
fn removes_only_scripts_that_were_left_behind() {
    let temp = tempfile::tempdir().unwrap();
    let folder = temp.path().join("connect");
    let old = write(&folder, "a", None).unwrap();
    let recent = write(&folder, "b", None).unwrap();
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
    write(&folder, "c", None).unwrap();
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
    let ids = organize::execute(home, &report, Action::Read)
        .unwrap()
        .machines
        .into_iter()
        .map(|machine| machine.id)
        .collect::<Vec<_>>();
    let never = |_, _: &Path| -> Result<(), ConnectError> { panic!("opened a terminal") };

    let result = connect::execute(home, &report, &ids, never);
    assert_eq!(result.err(), Some(ConnectError::NoTerminal));
    settings::save(
        home,
        &Preferences {
            terminal: Some(Terminal::Iterm),
            ..Preferences::default()
        },
    )
    .unwrap();
    let result = connect::execute(home, &report, &[ids[0].clone(), "missing".into()], never);
    assert_eq!(result.err(), Some(WorkspaceError::Stale.into()));

    let result = connect::execute(home, &report, &ids, |_, _| {
        Err(ConnectError::TerminalMissing)
    });
    assert_eq!(result.err(), Some(ConnectError::TerminalMissing));
    assert_eq!(fs::read_dir(home.join("connect")).unwrap().count(), 0);
    assert_eq!(last(), None);

    let view = connect::execute(home, &report, &ids, |terminal, script| {
        assert_eq!(terminal, Terminal::Iterm);
        let text = fs::read_to_string(script).unwrap();
        #[cfg(target_os = "macos")]
        assert_eq!(text, "#!/bin/sh\nrm -f -- \"$0\"\nexec ssh -- 'work'\n");
        #[cfg(not(target_os = "macos"))]
        assert!(text.starts_with("#!/bin/sh\nrm -f -- \"$0\"\nssh -- 'work'\n"));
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
