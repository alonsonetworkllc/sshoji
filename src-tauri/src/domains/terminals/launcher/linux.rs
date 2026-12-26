use std::{
    env,
    ffi::OsStr,
    os::unix::process::CommandExt,
    path::{Path, PathBuf},
    process::Stdio,
    thread,
    time::{Duration, Instant},
};

use rustix::fs::{Access, access};

use crate::clients::program;
use crate::domains::terminals::types::ConnectError;
use crate::domains::workspace::types::{Terminal, WorkspaceError};

const POLL: Duration = Duration::from_millis(50);
/// How long a terminal has to report that it could not start, for example without a display.
const START: Duration = Duration::from_millis(500);

/// Each terminal's program and what it expects before the command to run.
const TERMINALS: [(Terminal, &str, &[&str]); 10] = [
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

fn find(program: &str, path: &OsStr) -> Option<PathBuf> {
    env::split_paths(path)
        .filter(|folder| folder.is_absolute())
        .map(|folder| folder.join(program))
        .find(|file| file.is_file() && access(file, Access::EXEC_OK).is_ok())
}

pub fn installed() -> Vec<Terminal> {
    installed_in(&env::var_os("PATH").unwrap_or_default())
}

pub fn open(terminal: Terminal, script: &Path) -> Result<(), ConnectError> {
    open_in(&env::var_os("PATH").unwrap_or_default(), terminal, script)
}

pub(in crate::domains::terminals) fn installed_in(path: &OsStr) -> Vec<Terminal> {
    TERMINALS
        .into_iter()
        .filter(|(_, program, _)| find(program, path).is_some())
        .map(|(terminal, ..)| terminal)
        .collect()
}

pub(in crate::domains::terminals) fn open_in(
    path: &OsStr,
    terminal: Terminal,
    script: &Path,
) -> Result<(), ConnectError> {
    let (file, before) = TERMINALS
        .into_iter()
        .find(|(entry, ..)| *entry == terminal)
        .and_then(|(_, program, before)| Some((find(program, path)?, before)))
        .ok_or(ConnectError::TerminalMissing)?;
    let mut child = program::command(file)
        .args(before)
        .arg(script)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .process_group(0)
        .spawn()
        .map_err(|_| WorkspaceError::Failed)?;
    // Some terminals hand the script to a running window and end. Others stay until they close.
    let started = Instant::now();
    while started.elapsed() < START {
        match child.try_wait() {
            Ok(Some(status)) if status.success() => return Ok(()),
            Ok(None) => thread::sleep(POLL),
            _ => return Err(WorkspaceError::Failed.into()),
        }
    }
    thread::spawn(move || child.wait());
    Ok(())
}
