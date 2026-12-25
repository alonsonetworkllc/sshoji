use std::{
    collections::{BTreeMap, BTreeSet},
    ffi::OsString,
    io::{self, BufRead, BufReader, PipeReader, Read},
    process::{Child, Command, Stdio},
    sync::{
        Arc, Mutex, MutexGuard, PoisonError,
        mpsc::{self, RecvTimeoutError},
    },
    thread,
    time::{Duration, Instant},
};

use super::types::{ForwardFailure, ForwardState, ForwardStatus};
use crate::domains::workspace::types::Forward;

const LINE_BYTES: u64 = 8 * 1024;
const TAIL_BYTES: usize = 8 * 1024;
const POLL: Duration = Duration::from_millis(250);
// Without ExitOnForwardFailure, the text on stderr is the only sign of a failed bind, so LogLevel
// must not hide it. The empty line ends a banner that has no newline of its own.
const OPTIONS: [&str; 14] = [
    "BatchMode=yes",
    "LogLevel=ERROR",
    "ExitOnForwardFailure=no",
    "ClearAllForwardings=no",
    "ConnectTimeout=10",
    "ServerAliveInterval=15",
    "ServerAliveCountMax=3",
    "ControlMaster=no",
    "ControlPath=none",
    "ForkAfterAuthentication=no",
    "ForwardAgent=no",
    "ForwardX11=no",
    "PermitLocalCommand=yes",
    "LocalCommand=echo; echo ready",
];

/// Becomes ssh, next to a watcher that ends the process group when stdin closes. The system closes
/// it even when the app is killed, so ssh cannot outlive the app and keep the port.
const TIED_TO_APP: &str =
    r#"exec 3<&0; { cat <&3; kill 0; } >/dev/null 2>&1 & exec "$@" </dev/null 3<&-"#;

/// Owns the `ssh` process behind each forwarded port, and the last failure of the others.
pub struct Forwards {
    ssh: OsString,
    pub(super) limit: Duration,
    changed: Box<dyn Fn(Vec<ForwardStatus>) + Send + Sync>,
    ports: Mutex<Ports>,
}

#[derive(Default)]
struct Ports {
    closed: bool,
    runs: u64,
    entries: BTreeMap<u16, Entry>,
}

struct Entry {
    run: u64,
    state: ForwardState,
    reason: Option<ForwardFailure>,
    child: Option<Child>,
}

impl Ports {
    fn statuses(&self) -> Vec<ForwardStatus> {
        self.entries
            .iter()
            .map(|(&listen_port, entry)| ForwardStatus {
                listen_port,
                state: entry.state,
                reason: entry.reason,
            })
            .collect()
    }

    /// The entry a supervisor started, unless it was stopped or replaced since.
    fn current(&mut self, port: u16, run: u64) -> Option<&mut Entry> {
        self.entries.get_mut(&port).filter(|entry| entry.run == run)
    }
}

impl Forwards {
    /// `changed` runs while the state is locked, so its calls arrive in order. It must not call back.
    pub fn new(
        ssh: impl Into<OsString>,
        changed: impl Fn(Vec<ForwardStatus>) + Send + Sync + 'static,
    ) -> Self {
        Self {
            ssh: ssh.into(),
            limit: Duration::from_secs(30),
            changed: Box::new(changed),
            ports: Mutex::default(),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Ports> {
        self.ports.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn statuses(&self) -> Vec<ForwardStatus> {
        self.lock().statuses()
    }

    /// Does nothing when the port is already starting or running.
    pub fn start(self: &Arc<Self>, alias: &str, forward: &Forward) {
        let port = forward.listen_port;
        let mut ports = self.lock();
        let active = ports
            .entries
            .get(&port)
            .is_some_and(|entry| entry.child.is_some());
        if ports.closed || active {
            return;
        }
        ports.runs += 1;
        let run = ports.runs;
        let mut entry = Entry {
            run,
            state: ForwardState::Failed,
            reason: Some(ForwardFailure::Failed),
            child: None,
        };
        if let Ok((child, output)) = spawn(&self.ssh, alias, forward) {
            let forwards = self.clone();
            thread::spawn(move || forwards.supervise(port, run, output));
            entry.state = ForwardState::Starting;
            entry.reason = None;
            entry.child = Some(child);
        }
        ports.entries.insert(port, entry);
        (self.changed)(ports.statuses());
    }

    /// Turns the port off. Its process is gone when this returns, so the port is free again.
    pub fn stop(&self, port: u16) {
        let mut ports = self.lock();
        if let Some(entry) = ports.entries.remove(&port) {
            if let Some(child) = entry.child {
                end(child);
            }
            (self.changed)(ports.statuses());
        }
    }

    pub fn stop_except(&self, saved: &BTreeSet<u16>) {
        for status in self.statuses() {
            if !saved.contains(&status.listen_port) {
                self.stop(status.listen_port);
            }
        }
    }

    /// Ends every forward and refuses new ones.
    pub fn close(&self) {
        let mut ports = self.lock();
        ports.closed = true;
        for child in std::mem::take(&mut ports.entries)
            .into_values()
            .filter_map(|entry| entry.child)
        {
            end(child);
        }
    }

    fn supervise(&self, port: u16, run: u64, output: PipeReader) {
        let heard = Arc::new(Mutex::new(Heard::default()));
        let (sender, ready) = mpsc::channel();
        let hearing = heard.clone();
        thread::spawn(move || listen(output, port, &hearing, sender));

        let heard = || heard.lock().unwrap_or_else(PoisonError::into_inner);
        let deadline = Instant::now() + self.limit;
        // A proxy that outlives ssh can keep the pipe open, so its end is not the only sign.
        let mut ended = false;
        let reason = loop {
            match ready.recv_timeout(POLL) {
                Ok(()) => {
                    if let Some(reason) = heard().refused {
                        break reason;
                    }
                    self.ready(port, run);
                    while self.alive(port, run) {
                        thread::sleep(POLL);
                    }
                    break ForwardFailure::Stopped;
                }
                Err(RecvTimeoutError::Timeout) if !ended => {
                    if Instant::now() >= deadline {
                        break ForwardFailure::Failed;
                    }
                    ended = !self.alive(port, run);
                }
                Err(_) => break heard().failure(),
            }
        };
        self.fail(port, run, reason);
    }

    fn ready(&self, port: u16, run: u64) {
        let mut ports = self.lock();
        if let Some(entry) = ports.current(port, run) {
            entry.state = ForwardState::Running;
            (self.changed)(ports.statuses());
        }
    }

    fn alive(&self, port: u16, run: u64) -> bool {
        self.lock()
            .current(port, run)
            .and_then(|entry| entry.child.as_mut())
            .is_some_and(|child| matches!(child.try_wait(), Ok(None)))
    }

    fn fail(&self, port: u16, run: u64, reason: ForwardFailure) {
        let mut ports = self.lock();
        if let Some(entry) = ports.current(port, run) {
            if let Some(child) = entry.child.take() {
                end(child);
            }
            entry.state = ForwardState::Failed;
            entry.reason = Some(reason);
            (self.changed)(ports.statuses());
        }
    }
}

/// Starts ssh with its output and errors in one pipe, so their order is known.
fn spawn(ssh: &OsString, alias: &str, forward: &Forward) -> io::Result<(Child, PipeReader)> {
    let Forward {
        listen_port,
        target_host,
        target_port,
        ..
    } = forward;
    let target = if target_host.contains(':') {
        format!("[{target_host}]")
    } else {
        target_host.clone()
    };
    let (output, writer) = io::pipe()?;
    let mut command = Command::new("/bin/sh");
    command
        .args(["-c", TIED_TO_APP, "sh"])
        .arg(ssh)
        .args(["-N", "-T"])
        .args(OPTIONS.iter().flat_map(|option| ["-o", option]))
        .arg("-L")
        .arg(format!("127.0.0.1:{listen_port}:{target}:{target_port}"))
        .args(["--", alias])
        .stdin(Stdio::piped())
        .stdout(writer.try_clone()?)
        .stderr(writer);
    // Its own group lets `end` and the watcher reach the proxies that ssh starts.
    #[cfg(unix)]
    std::os::unix::process::CommandExt::process_group(&mut command, 0);
    Ok((command.spawn()?, output))
}

fn end(mut child: Child) {
    #[cfg(unix)]
    let _ = rustix::process::kill_process_group(
        rustix::process::Pid::from_child(&child),
        rustix::process::Signal::KILL,
    );
    let _ = child.kill();
    let _ = child.wait();
}

/// What ssh said before `ready`.
#[derive(Default)]
struct Heard {
    tail: Vec<u8>,
    in_use: bool,
    /// Why ssh does not listen on our own port. Other ports in the user's config do not count.
    refused: Option<ForwardFailure>,
}

impl Heard {
    fn line(&mut self, port: u16, line: &[u8]) {
        let text = String::from_utf8_lossy(line).to_ascii_lowercase();
        self.in_use |= text.contains(&format!("[127.0.0.1]:{port}: address already in use"));
        let ours = text
            .split_once("cannot listen to port: ")
            .and_then(|(_, rest)| rest.split(|c: char| !c.is_ascii_digit()).next())
            .is_some_and(|number| number == port.to_string());
        if ours {
            self.refused = Some(if self.in_use {
                ForwardFailure::PortInUse
            } else {
                ForwardFailure::Failed
            });
        }
        self.tail.extend_from_slice(line);
        let excess = self.tail.len().saturating_sub(TAIL_BYTES);
        self.tail.drain(..excess);
    }

    fn failure(&self) -> ForwardFailure {
        if let Some(reason) = self.refused {
            return reason;
        }
        let errors = String::from_utf8_lossy(&self.tail).to_ascii_lowercase();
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
}

/// Signals `ready`, then reads to the end so ssh never blocks.
fn listen(output: PipeReader, port: u16, heard: &Mutex<Heard>, ready: mpsc::Sender<()>) {
    let mut output = BufReader::new(output);
    let mut line = Vec::new();
    while let Ok(1..) = output
        .by_ref()
        .take(LINE_BYTES)
        .read_until(b'\n', &mut line)
    {
        if line.trim_ascii() == b"ready" {
            let _ = ready.send(());
            let _ = io::copy(&mut output, &mut io::sink());
            return;
        }
        heard
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .line(port, &line);
        line.clear();
    }
}
