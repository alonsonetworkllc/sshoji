use std::{
    ffi::OsStr,
    io::{self, PipeReader},
    process::{Child, Stdio},
};

use super::types::ForwardFailure;
use crate::{clients::program, domains::workspace::types::Forward};

const OPTIONS: [&str; 7] = [
    "BatchMode=yes",
    "ConnectTimeout=10",
    "ControlMaster=no",
    "ControlPath=none",
    "ForkAfterAuthentication=no",
    "ForwardAgent=no",
    "ForwardX11=no",
];

/// Becomes ssh, next to a watcher that ends the process group when stdin closes. The system closes
/// it even when the app is killed, so ssh cannot outlive the app and keep the port.
const TIED_TO_APP: &str =
    r#"exec 3<&0; { cat <&3; kill 0; } >/dev/null 2>&1 & exec "$@" </dev/null 3<&-"#;

/// Starts ssh with its output and errors in one pipe, so their order is known.
pub fn spawn(
    ssh: &OsStr,
    options: &[&str],
    action: &[&str],
    alias: &str,
) -> io::Result<(Child, PipeReader)> {
    let (output, writer) = io::pipe()?;
    let mut command = program::command("/bin/sh");
    command
        .args(["-c", TIED_TO_APP, "sh"])
        .arg(ssh)
        .args(
            OPTIONS
                .iter()
                .chain(options)
                .flat_map(|option| ["-o", option]),
        )
        .args(action)
        .args(["--", alias])
        .stdin(Stdio::piped())
        .stdout(writer.try_clone()?)
        .stderr(writer);
    // Its own group lets `end` and the watcher reach the proxies that ssh starts.
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(&mut command, 0);
    Ok((command.spawn()?, output))
}

pub fn end(mut child: Child) {
    #[cfg(unix)]
    let _ = rustix::process::kill_process_group(
        rustix::process::Pid::from_child(&child),
        rustix::process::Signal::KILL,
    );
    let _ = child.kill();
    let _ = child.wait();
}

/// The forward's target as ssh reads it. The server looks the name up, not this computer.
pub fn target(forward: &Forward) -> String {
    let (host, port) = (&forward.target_host, forward.target_port);
    if host.contains(':') {
        format!("[{host}]:{port}")
    } else {
        format!("{host}:{port}")
    }
}

/// Why ssh could not sign in, from what it wrote.
pub fn failure(errors: &[u8]) -> ForwardFailure {
    let errors = String::from_utf8_lossy(errors).to_ascii_lowercase();
    let says = |texts: &[&str]| texts.iter().any(|text| errors.contains(text));
    if says(&[
        "host key verification failed",
        "remote host identification has changed",
    ]) {
        ForwardFailure::HostKey
    } else if says(&["permission denied"]) {
        ForwardFailure::Authentication
    } else if says(&[
        "could not resolve",
        "timed out",
        "connection refused",
        "no route to host",
        "network is unreachable",
    ]) {
        ForwardFailure::Unreachable
    } else {
        ForwardFailure::Failed
    }
}
