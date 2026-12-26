use std::{
    collections::{BTreeMap, BTreeSet},
    ffi::OsString,
    io::{self, BufRead, BufReader, PipeReader, Read},
    process::Child,
    sync::{
        Arc, Mutex, MutexGuard, PoisonError,
        mpsc::{self, RecvTimeoutError},
    },
    thread,
    time::{Duration, Instant},
};

use super::{
    check,
    ssh::{self, end},
    types::{ForwardFailure, ForwardState, ForwardStatus, ForwardTest},
};
use crate::domains::workspace::types::Forward;

const LINE_BYTES: u64 = 8 * 1024;
const TAIL_BYTES: usize = 8 * 1024;
const POLL: Duration = Duration::from_millis(250);
// Without ExitOnForwardFailure, the text on stderr is the only sign of a failed bind, so LogLevel
// must not hide it. The empty line ends a banner that has no newline of its own.
const OPTIONS: [&str; 7] = [
    "LogLevel=ERROR",
    "ExitOnForwardFailure=no",
    "ClearAllForwardings=no",
    "ServerAliveInterval=15",
    "ServerAliveCountMax=3",
    "PermitLocalCommand=yes",
    "LocalCommand=echo; echo ready",
];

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
        let target = ssh::target(forward);
        let [local, network] =
            ["127.0.0.1", "0.0.0.0"].map(|address| format!("{address}:{port}:{target}"));
        let mut action = vec!["-N", "-T"];
        // macOS lets 0.0.0.0 listen while another app holds the port on localhost. Asking for both
        // reports that, instead of sending local apps to the other one. Linux reports it for
        // 0.0.0.0 alone, and would refuse the second address.
        if !forward.open_to_network || cfg!(target_os = "macos") {
            action.extend(["-L", &local]);
        }
        if forward.open_to_network {
            action.extend(["-L", &network]);
        }
        if let Ok((child, output)) = ssh::spawn(&self.ssh, &OPTIONS, &action, alias) {
            let forwards = self.clone();
            thread::spawn(move || forwards.supervise(port, run, output));
            entry.state = ForwardState::Starting;
            entry.reason = None;
            entry.child = Some(child);
        }
        ports.entries.insert(port, entry);
        (self.changed)(ports.statuses());
    }

    pub fn test(&self, alias: &str, forward: &Forward) -> ForwardTest {
        check::run(&self.ssh, self.limit, alias, forward)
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
        self.in_use |= ["127.0.0.1", "0.0.0.0"]
            .iter()
            .any(|address| text.contains(&format!("[{address}]:{port}: address already in use")));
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
        self.refused.unwrap_or_else(|| ssh::failure(&self.tail))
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
