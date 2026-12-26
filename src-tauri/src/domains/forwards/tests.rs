use super::{
    running::Forwards,
    types::{ForwardFailure, ForwardState, ForwardStatus, ForwardTest},
    use_cases::{edit, follow, start},
};
use crate::domains::{
    hosts::{types::HostReport, use_cases::read},
    workspace::{
        types::{Action, Forward, WorkspaceError},
        use_cases::organize,
    },
};
use rustix::process::{Pid, Signal, getpid, kill_process, test_kill_process};
use std::{
    fs,
    os::unix::{fs::PermissionsExt, process::ExitStatusExt},
    path::Path,
    process::{Command, Stdio},
    sync::{Arc, mpsc},
    time::{Duration, Instant},
};

const PORT: u16 = 15432;
const RUNNING: (ForwardState, Option<ForwardFailure>) = (ForwardState::Running, None);
const STARTING: (ForwardState, Option<ForwardFailure>) = (ForwardState::Starting, None);

/// Forwards whose `ssh` is a shell script in its own temporary folder. Like ssh with -N, the
/// scripts close their output after `ready`.
pub(super) struct Bench {
    pub folder: tempfile::TempDir,
    pub forwards: Arc<Forwards>,
    changes: mpsc::Receiver<Vec<ForwardStatus>>,
}

impl Bench {
    pub fn new(script: &str) -> Self {
        Self::with_limit(script, Duration::from_secs(30))
    }

    fn with_limit(script: &str, limit: Duration) -> Self {
        let folder = tempfile::tempdir().unwrap();
        let ssh = folder.path().join("ssh");
        let place = folder.path().display();
        fs::write(&ssh, format!("#!/bin/sh\ncd '{place}'\n{script}\n")).unwrap();
        fs::set_permissions(&ssh, fs::Permissions::from_mode(0o700)).unwrap();
        let (sender, changes) = mpsc::channel();
        let mut forwards = Forwards::new(ssh, move |statuses| {
            let _ = sender.send(statuses);
        });
        forwards.limit = limit;
        Self {
            folder,
            forwards: Arc::new(forwards),
            changes,
        }
    }

    fn start(&self) {
        self.forwards.start("work", &forward("localhost"));
    }

    /// The next reported change, as the state and reason of its only port.
    pub fn next(&self) -> Option<(ForwardState, Option<ForwardFailure>)> {
        let statuses = self.changes.recv_timeout(Duration::from_secs(10)).unwrap();
        assert!(statuses.len() < 2, "{statuses:?}");
        statuses.first().map(|status| (status.state, status.reason))
    }

    fn quiet(&self) {
        let change = self.changes.recv_timeout(Duration::from_millis(400));
        assert!(change.is_err(), "{change:?}");
    }

    fn pid(&self, file: &str) -> Pid {
        let path = self.folder.path().join(file);
        eventually(|| fs::read_to_string(&path).is_ok_and(|text| text.ends_with('\n')));
        let text = fs::read_to_string(path).unwrap();
        Pid::from_raw(text.trim().parse().unwrap()).unwrap()
    }
}

impl Drop for Bench {
    fn drop(&mut self) {
        self.forwards.close();
    }
}

pub(super) fn eventually(done: impl Fn() -> bool) {
    let deadline = Instant::now() + Duration::from_secs(10);
    while !done() {
        assert!(Instant::now() < deadline, "timed out");
        std::thread::sleep(Duration::from_millis(10));
    }
}

fn gone(pid: Pid) -> bool {
    test_kill_process(pid).is_err()
}

fn forward(target: &str) -> Forward {
    Forward {
        listen_port: PORT,
        target_host: target.into(),
        target_port: 5432,
        label: String::new(),
        open_to_network: false,
        favorite: false,
    }
}

#[test]
fn passes_the_forward_to_ssh_as_separate_arguments() {
    for (target, expected) in [("db.internal", "db.internal"), ("::1", "[::1]")] {
        let bench =
            Bench::new("printf '%s\\n' \"$@\" > arguments\necho ready\nexec sleep 60 >/dev/null");
        bench.forwards.start("-odd $(alias)", &forward(target));
        assert_eq!(bench.next(), Some(STARTING));
        assert_eq!(bench.next(), Some(RUNNING));
        let arguments = fs::read_to_string(bench.folder.path().join("arguments")).unwrap();
        let mut wanted = Vec::new();
        for option in [
            "BatchMode=yes",
            "ConnectTimeout=10",
            "ControlMaster=no",
            "ControlPath=none",
            "ForkAfterAuthentication=no",
            "ForwardAgent=no",
            "ForwardX11=no",
            "LogLevel=ERROR",
            "ExitOnForwardFailure=no",
            "ClearAllForwardings=no",
            "ServerAliveInterval=15",
            "ServerAliveCountMax=3",
            "PermitLocalCommand=yes",
            "LocalCommand=echo; echo ready",
        ] {
            wanted.extend(["-o".to_owned(), option.into()]);
        }
        wanted.extend([
            "-N".into(),
            "-T".into(),
            "-L".into(),
            format!("127.0.0.1:{PORT}:{expected}:5432"),
            "--".into(),
            "-odd $(alias)".into(),
        ]);
        assert_eq!(arguments.lines().collect::<Vec<_>>(), wanted);
    }
}

#[test]
fn tests_a_forward_by_what_ssh_says_about_its_target() {
    const SIGNED_IN: &str = "debug1: channel_connect_stdio_fwd: db.internal:5432";
    let refused = |reason: &str| format!("{SIGNED_IN}\nchannel 0: open failed: {reason}");
    for (text, expected) in [
        (
            format!("{SIGNED_IN}\ndebug2: channel 0: open confirm rwindow 2097152 rmax 32768"),
            ForwardTest::Success,
        ),
        (
            refused("connect failed: Connection refused"),
            ForwardTest::Refused,
        ),
        (
            refused("connect failed: Name or service not known"),
            ForwardTest::UnknownName,
        ),
        (
            refused("connect failed: Temporary failure in name resolution"),
            ForwardTest::UnknownName,
        ),
        (
            refused("connect failed: Connection timed out"),
            ForwardTest::NoAnswer,
        ),
        (
            refused("administratively prohibited: open failed"),
            ForwardTest::Forbidden,
        ),
        (SIGNED_IN.into(), ForwardTest::Failed),
        // A jump host that cannot reach the server says nothing about the target.
        (
            "channel 0: open failed: connect failed: Connection refused".into(),
            ForwardTest::Unreachable,
        ),
        (
            "debug1: Next authentication method: publickey\nme@work: Permission denied (publickey)."
                .into(),
            ForwardTest::Authentication,
        ),
        (
            "Host key verification failed.".into(),
            ForwardTest::HostKey,
        ),
    ] {
        let bench = Bench::new(&format!("cat <<'END'\n{text}\nEND"));
        let found = bench.forwards.test("work", &forward("db.internal"));
        assert_eq!(found, expected, "{text}");
        assert_eq!(bench.forwards.statuses(), []);
    }
}

#[test]
fn a_test_without_an_answer_ends_with_its_ssh() {
    let bench = Bench::with_limit(
        "echo $$ > pid; echo 'debug1: channel_connect_stdio_fwd: db:1'; exec sleep 60",
        Duration::from_millis(500),
    );
    let found = bench.forwards.test("work", &forward("db"));
    assert_eq!(found, ForwardTest::NoAnswer);
    assert!(gone(bench.pid("pid")));
}

#[test]
fn explains_each_failure_from_the_end_of_stderr() {
    for (text, expected) in [
        (
            "bind [127.0.0.1]:15432: Address already in use\nchannel_setup_fwd_listener_tcpip: cannot listen to port: 15432",
            ForwardFailure::PortInUse,
        ),
        (
            "bind [127.0.0.1]:8080: Address already in use\nchannel_setup_fwd_listener_tcpip: cannot listen to port: 8080\nConnection reset by peer",
            ForwardFailure::Failed,
        ),
        (
            "me@work: Permission denied (publickey).",
            ForwardFailure::Authentication,
        ),
        ("Host key verification failed.", ForwardFailure::HostKey),
        (
            "@ WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED! @\nme@work: Permission denied",
            ForwardFailure::HostKey,
        ),
        (
            "ssh: Could not resolve hostname work: nodename nor servname provided",
            ForwardFailure::Unreachable,
        ),
        (
            "ssh: connect to host work port 22: Operation timed out",
            ForwardFailure::Unreachable,
        ),
        (
            "ssh: connect to host work port 22: Connection refused",
            ForwardFailure::Unreachable,
        ),
        (
            "ssh: connect to host work port 22: No route to host",
            ForwardFailure::Unreachable,
        ),
        ("Something else", ForwardFailure::Failed),
    ] {
        // More than a pipe holds, so ssh would block if nothing read it.
        let bench = Bench::new(&format!(
            "head -c 200000 /dev/zero | tr '\\0' x >&2\ncat >&2 <<'END'\n\n{text}\nEND\nexit 255"
        ));
        bench.start();
        assert_eq!(bench.next(), Some(STARTING));
        assert_eq!(
            bench.next(),
            Some((ForwardState::Failed, Some(expected))),
            "{text}"
        );
        bench.quiet();
    }
}

#[test]
fn only_its_own_port_decides_whether_a_forward_runs() {
    let refused = |port: u16, why: &str| {
        format!(
            "bind [127.0.0.1]:{port}: {why}\r\nchannel_setup_fwd_listener_tcpip: cannot listen to port: {port}\r\nCould not request local forwarding.\r\n"
        )
    };
    let in_use = "Address already in use";
    let failed = |reason| (ForwardState::Failed, Some(reason));
    for (text, expected) in [
        (
            refused(PORT, in_use) + &refused(8080, in_use),
            failed(ForwardFailure::PortInUse),
        ),
        (
            refused(8080, in_use) + &refused(PORT, "Can't assign requested address"),
            failed(ForwardFailure::Failed),
        ),
        (refused(8080, in_use), RUNNING),
        (refused(1543, in_use), RUNNING),
        (refused(5432, in_use), RUNNING),
        (refused(PORT, in_use).replace("15432", "154321"), RUNNING),
    ] {
        // The noise after the text is more than the buffer keeps.
        let bench = Bench::new(&format!(
            "echo $$ > pid\ncat >&2 <<'END'\n{text}END\nhead -c 20000 /dev/zero | tr '\\0' x >&2\necho\necho ready\nexec sleep 60 >/dev/null"
        ));
        bench.start();
        assert_eq!(bench.next(), Some(STARTING));
        assert_eq!(bench.next(), Some(expected), "{text}");
        assert_eq!(gone(bench.pid("pid")), expected != RUNNING);
    }
}

#[test]
fn a_proxy_that_outlives_ssh_does_not_hide_its_failure() {
    let bench = Bench::new("sleep 60 &\necho 'Host key verification failed.' >&2\nexit 255");
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    let failed = (ForwardState::Failed, Some(ForwardFailure::HostKey));
    assert_eq!(bench.next(), Some(failed));
}

#[test]
fn reports_a_missing_ssh_and_a_connection_that_never_gets_ready() {
    let failed = Some((ForwardState::Failed, Some(ForwardFailure::Failed)));
    let bench = Bench::new("");
    fs::remove_file(bench.folder.path().join("ssh")).unwrap();
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), failed);

    let bench = Bench::with_limit(
        "echo $$ > pid\necho 'not ready'\nexec sleep 60 >/dev/null",
        Duration::from_millis(500),
    );
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    let pid = bench.pid("pid");
    assert_eq!(bench.next(), failed);
    assert!(gone(pid));
}

#[test]
fn keeps_a_forward_that_ended_until_it_starts_again() {
    let bench = Bench::new(
        "echo ready\nexec >/dev/null\nwhile [ ! -e exit ]; do sleep 0.02; done\nrm exit",
    );
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    bench.start();
    assert_eq!(bench.next(), Some(RUNNING));
    bench.start();
    bench.quiet();

    fs::write(bench.folder.path().join("exit"), "").unwrap();
    let stopped = (ForwardState::Failed, Some(ForwardFailure::Stopped));
    assert_eq!(bench.next(), Some(stopped));
    assert_eq!(
        bench.forwards.statuses(),
        [ForwardStatus {
            listen_port: PORT,
            state: stopped.0,
            reason: stopped.1,
        }]
    );

    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));
}

#[test]
fn a_stop_while_starting_is_final() {
    let bench = Bench::new("echo $$ > pid\nsleep 0.2\necho ready\nexec sleep 60 >/dev/null");
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    let pid = bench.pid("pid");
    bench.forwards.stop(PORT);
    assert!(gone(pid));
    assert_eq!(bench.next(), None);
    bench.quiet();
    bench.forwards.stop(PORT);
    bench.quiet();
}

#[test]
fn the_end_of_a_stopped_process_does_not_fail_its_replacement() {
    let bench = Bench::new("echo ready\nexec sleep 60 >/dev/null");
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));
    bench.forwards.stop(PORT);
    bench.start();
    assert_eq!(bench.next(), None);
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));
    bench.quiet();
}

/// Runs itself a second time as the app that gets killed.
#[test]
fn ssh_and_its_proxies_end_when_the_app_is_killed() {
    const FOLDER: &str = "SSHOJI_KILLED_APP";
    let script = format!(
        "echo $$ > \"${FOLDER}/pid\"\nsleep 60 &\necho $! > \"${FOLDER}/proxy\"\necho ready\nwait"
    );
    let bench = Bench::new(&script);
    if std::env::var_os(FOLDER).is_some() {
        bench.start();
        assert_eq!(bench.next(), Some(STARTING));
        assert_eq!(bench.next(), Some(RUNNING));
        kill_process(getpid(), Signal::KILL).unwrap();
    }
    let status = Command::new(std::env::current_exe().unwrap())
        .args([
            "--exact",
            "domains::forwards::tests::ssh_and_its_proxies_end_when_the_app_is_killed",
        ])
        .env(FOLDER, bench.folder.path())
        .env("TMPDIR", bench.folder.path())
        .stdout(Stdio::null())
        .status()
        .unwrap();
    assert_eq!(status.signal(), Some(Signal::KILL.as_raw()));
    let (pid, proxy) = (bench.pid("pid"), bench.pid("proxy"));
    eventually(|| gone(pid) && gone(proxy));
}

#[test]
fn closing_ends_ssh_and_its_proxies_and_refuses_new_forwards() {
    let bench = Bench::new("echo $$ > pid\nsleep 60 &\necho $! > proxy\necho ready\nwait");
    bench.start();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));
    let (pid, proxy) = (bench.pid("pid"), bench.pid("proxy"));
    bench.forwards.close();
    assert!(gone(pid));
    eventually(|| gone(proxy));
    bench.start();
    assert_eq!(bench.forwards.statuses(), []);
}

#[test]
fn serializes_the_reply_the_interface_expects() {
    let status = |state, reason| {
        serde_json::to_value(ForwardStatus {
            listen_port: PORT,
            state,
            reason,
        })
        .unwrap()
    };
    assert_eq!(
        status(ForwardState::Failed, Some(ForwardFailure::PortInUse)),
        serde_json::json!({ "listenPort": PORT, "state": "failed", "reason": "portInUse" })
    );
    assert_eq!(
        status(ForwardState::Running, None),
        serde_json::json!({ "listenPort": PORT, "state": "running", "reason": null })
    );
}

fn save(id: &str, previous: Option<u16>, listen_port: i64) -> Action {
    Action::SaveForward {
        id: id.into(),
        previous,
        listen_port,
        target_host: "localhost".into(),
        target_port: 5432,
        label: String::new(),
        open_to_network: false,
    }
}

fn config(home: &Path) -> HostReport {
    fs::create_dir_all(home.join(".ssh")).unwrap();
    fs::write(home.join(".ssh/config"), "Host work\nHost other\n").unwrap();
    read::execute(home)
}

#[test]
fn a_host_removed_from_the_config_turns_its_forward_off() {
    let bench = Bench::new("echo ready\nexec sleep 60 >/dev/null");
    let home = bench.folder.path();
    let report = config(home);
    let view = organize::execute(home, &report, Action::Read).unwrap();
    let work = view.machines.iter().find(|m| m.alias == "work").unwrap();
    organize::execute(home, &report, save(&work.id, None, PORT.into())).unwrap();
    start::execute(home, &report, &bench.forwards, PORT).unwrap();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));

    follow::execute(home, &report, &bench.forwards, Action::Read).unwrap();
    bench.quiet();

    fs::write(home.join(".ssh/config"), "Host other\n").unwrap();
    let report = read::execute(home);
    follow::execute(home, &report, &bench.forwards, Action::Read).unwrap();
    assert_eq!(bench.next(), None);
}

#[test]
fn an_accepted_change_turns_the_forward_off_and_a_rejected_one_leaves_it_on() {
    let bench = Bench::new("echo ready\nexec sleep 60 >/dev/null");
    let home = bench.folder.path();
    let report = config(home);
    let view = organize::execute(home, &report, Action::Read).unwrap();
    let id = |alias: &str| {
        let machine = view.machines.iter().find(|m| m.alias == alias).unwrap();
        machine.id.clone()
    };
    let (work, other) = (id("work"), id("other"));
    let change = |port, action| edit::execute(home, &report, &bench.forwards, port, action);
    change(None, save(&work, None, PORT.into())).unwrap();
    change(None, save(&other, None, 15433)).unwrap();

    assert_eq!(
        start::execute(home, &report, &bench.forwards, 15999),
        Err(WorkspaceError::Stale)
    );
    start::execute(home, &report, &bench.forwards, PORT).unwrap();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));

    let rejected = change(Some(PORT), save(&work, Some(PORT), 15433));
    assert!(matches!(rejected, Err(WorkspaceError::Conflict)));
    let rejected = change(Some(PORT), save(&other, Some(PORT), 15434));
    assert!(matches!(rejected, Err(WorkspaceError::Stale)));
    bench.quiet();

    change(Some(PORT), save(&work, Some(PORT), 15434)).unwrap();
    assert_eq!(bench.next(), None);

    start::execute(home, &report, &bench.forwards, 15434).unwrap();
    assert_eq!(bench.next(), Some(STARTING));
    assert_eq!(bench.next(), Some(RUNNING));
    let delete = Action::DeleteForward {
        id: work,
        listen_port: 15434,
    };
    change(Some(15434), delete).unwrap();
    assert_eq!(bench.next(), None);
}
