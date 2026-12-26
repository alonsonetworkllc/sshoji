use super::{
    tests::{Bench, eventually},
    types::{ForwardFailure, ForwardState, ForwardTest},
};
use crate::domains::{connections::fixture::Loopback, workspace::types::Forward};
use std::{
    fs,
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    time::Duration,
};

fn bench(server: &Loopback, extra: &str) -> Bench {
    // OpenSSH finds ~/.ssh through the account, not HOME, so every path is given.
    let ssh = server.home.join(".ssh");
    let config = server.home.join("client_config");
    fs::write(
        &config,
        format!(
            "Host fixture\n HostName 127.0.0.1\n Port {}\n User {}\n IdentityFile {}\n IdentitiesOnly yes\n IdentityAgent none\n UserKnownHostsFile {}\n GlobalKnownHostsFile /dev/null\n{extra}",
            server.port,
            server.user,
            ssh.join("client_key").display(),
            ssh.join("known_hosts").display()
        ),
    )
    .unwrap();
    Bench::new(&format!("exec ssh -F '{}' \"$@\"", config.display()))
}

/// The port of a server that sends the first four bytes back.
fn echo() -> u16 {
    let target = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = target.local_addr().unwrap().port();
    std::thread::spawn(move || {
        for mut stream in target.incoming().flatten() {
            let mut received = [0; 4];
            let _ = stream.read_exact(&mut received);
            let _ = stream.write_all(&received);
        }
    });
    port
}

fn forward(listen_port: u16, target_port: u16) -> Forward {
    Forward {
        listen_port,
        target_host: "127.0.0.1".into(),
        target_port,
        label: String::new(),
        open_to_network: false,
        favorite: false,
    }
}

fn carries_traffic(port: u16) {
    let mut client = TcpStream::connect(("127.0.0.1", port)).unwrap();
    client
        .set_read_timeout(Some(Duration::from_secs(10)))
        .unwrap();
    client.write_all(b"ping").unwrap();
    let mut received = [0; 4];
    client.read_exact(&mut received).unwrap();
    assert_eq!(&received, b"ping");
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn tests_the_target_from_the_server_while_the_port_here_is_busy() {
    let server = Loopback::start(0);
    let bench = bench(&server, " LogLevel QUIET\n");
    let busy = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = busy.local_addr().unwrap().port();
    let closed = TcpListener::bind("127.0.0.1:0").unwrap();
    let refused = closed.local_addr().unwrap().port();
    drop(closed);
    let open = echo();
    for (host, target_port, expected) in [
        ("127.0.0.1", open, ForwardTest::Success),
        ("localhost", open, ForwardTest::Success),
        ("127.0.0.1", refused, ForwardTest::Refused),
        ("no-such-name.invalid", open, ForwardTest::UnknownName),
    ] {
        let forward = Forward {
            target_host: host.into(),
            ..forward(port, target_port)
        };
        let found = bench.forwards.test("fixture", &forward);
        assert_eq!(found, expected, "{host}:{target_port}");
    }
    fs::write(server.home.join(".ssh/known_hosts"), "").unwrap();
    let found = bench.forwards.test("fixture", &forward(port, open));
    assert_eq!(found, ForwardTest::HostKey);
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn listens_beyond_this_computer_only_when_asked() {
    let server = Loopback::start(0);
    let bench = bench(&server, "");
    let free = TcpListener::bind("127.0.0.1:0").unwrap();
    let port = free.local_addr().unwrap().port();
    let target = echo();
    let starting = Some((ForwardState::Starting, None));
    let open = |open_to_network| Forward {
        open_to_network,
        ..forward(port, target)
    };

    // Another app on localhost would otherwise answer in place of the forward.
    bench.forwards.start("fixture", &open(true));
    assert_eq!(bench.next(), starting);
    assert_eq!(
        bench.next(),
        Some((ForwardState::Failed, Some(ForwardFailure::PortInUse)))
    );
    drop(free);

    for wide in [false, true] {
        bench.forwards.start("fixture", &open(wide));
        assert_eq!(bench.next(), starting);
        assert_eq!(bench.next(), Some((ForwardState::Running, None)));
        carries_traffic(port);
        // Only a port that listens on every address blocks this one. On Linux localhost alone
        // blocks it too, but there every 127 address is this computer.
        #[cfg(target_os = "macos")]
        assert_eq!(TcpListener::bind(("0.0.0.0", port)).is_err(), wide);
        #[cfg(target_os = "linux")]
        assert_eq!(TcpStream::connect(("127.0.0.2", port)).is_ok(), wide);
        bench.forwards.stop(port);
        assert_eq!(bench.next(), None);
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn runs_two_forwards_beside_one_from_the_config() {
    let server = Loopback::start(0);
    let target = echo();
    let free = [0; 3].map(|_| TcpListener::bind("127.0.0.1:0").unwrap());
    let [own, first, second] = free.map(|port| port.local_addr().unwrap().port());
    let bench = bench(
        &server,
        &format!(" LogLevel QUIET\n LocalForward {own} 127.0.0.1:{target}\n"),
    );
    for port in [first, second] {
        bench.forwards.start("fixture", &forward(port, target));
        eventually(|| {
            let statuses = bench.forwards.statuses();
            let status = statuses.iter().find(|s| s.listen_port == port).unwrap();
            assert_ne!(status.state, ForwardState::Failed, "{statuses:?}");
            status.state == ForwardState::Running
        });
    }
    for port in [own, first, second] {
        carries_traffic(port);
    }
}

#[test]
#[ignore = "requires local sshd and ssh-keygen"]
fn carries_traffic_over_a_real_connection_and_frees_the_port() {
    let server = Loopback::start(0);
    let bench = bench(&server, " LogLevel QUIET\n");
    let free = TcpListener::bind("127.0.0.1:0").unwrap();
    let forward = forward(free.local_addr().unwrap().port(), echo());
    let starting = Some((ForwardState::Starting, None));
    bench.forwards.start("fixture", &forward);
    assert_eq!(bench.next(), starting);
    assert_eq!(
        bench.next(),
        Some((ForwardState::Failed, Some(ForwardFailure::PortInUse)))
    );
    drop(free);

    // The second round proves that a stop frees the port at once.
    for _ in 0..2 {
        bench.forwards.start("fixture", &forward);
        assert_eq!(bench.next(), starting);
        assert_eq!(bench.next(), Some((ForwardState::Running, None)));
        carries_traffic(forward.listen_port);
        bench.forwards.stop(forward.listen_port);
        assert_eq!(bench.next(), None);
    }

    fs::write(server.home.join(".ssh/known_hosts"), "").unwrap();
    bench.forwards.start("fixture", &forward);
    assert_eq!(bench.next(), starting);
    assert_eq!(
        bench.next(),
        Some((ForwardState::Failed, Some(ForwardFailure::HostKey)))
    );
}
