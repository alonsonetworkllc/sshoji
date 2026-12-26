use tauri::{AppHandle, Manager};

/// Brings the window to the front, also when it is minimized.
#[cfg(any(target_os = "macos", target_os = "linux"))]
pub fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Started from a terminal, runs a second copy without it and returns true, so the prompt comes back.
/// Without a display the app stays attached, so the terminal shows why it cannot open.
/// Debug builds stay attached for `tauri dev`.
#[cfg(all(target_os = "linux", not(debug_assertions)))]
pub fn detach() -> bool {
    use std::{
        env,
        io::{IsTerminal, stderr, stdin, stdout},
        os::unix::process::CommandExt,
        process::{Command, Stdio},
    };

    let terminal = stdin().is_terminal() || stdout().is_terminal() || stderr().is_terminal();
    let display = ["DISPLAY", "WAYLAND_DISPLAY"]
        .iter()
        .any(|name| env::var_os(name).is_some_and(|value| !value.is_empty()));
    if !terminal || !display {
        return false;
    }
    let Ok(program) = env::current_exe() else {
        return false;
    };
    let mut copy = Command::new(program);
    copy.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    // SAFETY: `setsid` only makes a system call, which is allowed between fork and exec.
    // It runs before `spawn` returns, so closing the terminal at once cannot stop the copy.
    unsafe {
        copy.pre_exec(|| Ok(rustix::process::setsid().map(drop)?));
    }
    copy.spawn().is_ok()
}
