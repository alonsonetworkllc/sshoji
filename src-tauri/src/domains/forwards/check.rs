use std::{
    ffi::OsStr,
    io::{BufRead, BufReader, PipeReader},
    sync::mpsc::{self, Receiver, RecvTimeoutError},
    thread,
    time::{Duration, Instant},
};

use super::{
    ssh,
    types::{ForwardFailure, ForwardTest},
};
use crate::domains::workspace::types::Forward;

// Only the debug output tells that the server reached the target.
const OPTIONS: [&str; 3] = [
    "LogLevel=DEBUG2",
    "ClearAllForwardings=yes",
    "PermitLocalCommand=no",
];

/// Asks the server to open one connection to the forward's target, then closes it. Opens no port
/// here, so it works whether the forward is on or off.
pub fn run(program: &OsStr, limit: Duration, alias: &str, forward: &Forward) -> ForwardTest {
    let action = ["-W", &ssh::target(forward)];
    let Ok((child, output)) = ssh::spawn(program, &OPTIONS, &action, alias) else {
        return ForwardTest::Failed;
    };
    let result = follow(&lines(output), limit);
    ssh::end(child);
    result
}

fn lines(output: PipeReader) -> Receiver<Vec<u8>> {
    let (sender, lines) = mpsc::channel();
    thread::spawn(move || {
        let _ = BufReader::new(output)
            .split(b'\n')
            .map_while(Result::ok)
            .try_for_each(|line| sender.send(line));
    });
    lines
}

fn follow(lines: &Receiver<Vec<u8>>, limit: Duration) -> ForwardTest {
    let mut deadline = Instant::now() + limit;
    let mut errors = Vec::new();
    // A jump host can report a failed channel of its own before ssh signs in.
    let mut signed_in = false;
    loop {
        let left = deadline.saturating_duration_since(Instant::now());
        let line = match lines.recv_timeout(left) {
            Ok(line) => String::from_utf8_lossy(&line).into_owned(),
            Err(RecvTimeoutError::Timeout) if signed_in => return ForwardTest::NoAnswer,
            Err(_) if signed_in => return ForwardTest::Failed,
            Err(_) => return ssh::failure(&errors).into(),
        };
        if signed_in {
            if line.contains(": open confirm") {
                return ForwardTest::Success;
            }
            if let Some((_, reason)) = line.split_once(": open failed: ") {
                return refusal(reason);
            }
        } else if !line.starts_with("debug") {
            errors.extend_from_slice(line.as_bytes());
            errors.push(b'\n');
        } else if line.contains("channel_connect_stdio_fwd") {
            signed_in = true;
            deadline = Instant::now() + limit.min(Duration::from_secs(10));
        }
    }
}

/// The server's own words for why it could not reach the target.
fn refusal(reason: &str) -> ForwardTest {
    let reason = reason.to_ascii_lowercase();
    let says = |texts: &[&str]| texts.iter().any(|text| reason.contains(text));
    if says(&["prohibited"]) {
        ForwardTest::Forbidden
    } else if says(&["refused"]) {
        ForwardTest::Refused
    } else if says(&[
        "not known",
        "name resolution",
        "does not resolve",
        "no address associated",
        "unknown host",
    ]) {
        ForwardTest::UnknownName
    } else {
        ForwardTest::NoAnswer
    }
}

impl From<ForwardFailure> for ForwardTest {
    fn from(failure: ForwardFailure) -> Self {
        match failure {
            ForwardFailure::Authentication => Self::Authentication,
            ForwardFailure::HostKey => Self::HostKey,
            ForwardFailure::Unreachable => Self::Unreachable,
            _ => Self::Failed,
        }
    }
}
