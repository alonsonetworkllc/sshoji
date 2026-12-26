use super::{
    Outcome,
    known_hosts::{self, ServerKey},
    planner::{Plan, Server},
    use_cases::unlock_key::Passphrases,
};
use crate::domains::keys::{
    probe,
    types::{Kind as KeyKind, Status as KeyStatus},
};
use ssh2::{CheckResult, Session};
use std::net::{Shutdown, SocketAddr, TcpStream, ToSocketAddrs};
use std::path::Path;
use std::sync::mpsc;
use std::time::{Duration, Instant};
use zeroize::Zeroizing;

#[cfg(unix)]
mod tunnel;
#[cfg(not(unix))]
mod tunnel {
    use super::{Outcome, Server, Session, TcpStream};

    pub(super) fn open(_: Session, _: TcpStream, _: &Server) -> Result<TcpStream, Outcome> {
        Err(Outcome::Unsupported)
    }
}

/// The time each server gets to answer and accept the key.
const TIMEOUT: Duration = Duration::from_secs(10);

pub(crate) struct Connection {
    pub(crate) session: Session,
    /// The socket to the first server. Shutting it down ends a session that stopped answering.
    pub(crate) stream: TcpStream,
    /// Tells servers apart, including two that are reached through the same jump server.
    pub(crate) machine: String,
}

pub(crate) fn authenticated_session(
    home: &Path,
    plan: &Plan,
    passphrases: &Passphrases,
) -> Result<Connection, Outcome> {
    session_with_timeout(home, plan, passphrases, TIMEOUT)
}

/// Resolves the name and opens one connection, trying its accepted addresses in order.
pub(super) fn dial(
    host: &str,
    port: u16,
    deadline: Instant,
    accepts: fn(&SocketAddr) -> bool,
) -> Result<TcpStream, Outcome> {
    let remaining = || deadline.saturating_duration_since(Instant::now());
    let (tx, rx) = mpsc::sync_channel(1);
    let address = (host.to_owned(), port);
    std::thread::spawn(move || {
        let _ = tx.send(address.to_socket_addrs());
    });
    let addresses = rx
        .recv_timeout(remaining())
        .map_err(|_| Outcome::Timeout)?
        .map_err(|_| Outcome::Unreachable)?;
    for address in addresses.filter(accepts) {
        let remaining = remaining();
        if remaining.is_zero() {
            return Err(Outcome::Timeout);
        }
        match TcpStream::connect_timeout(&address, remaining) {
            Ok(stream) => return Ok(stream),
            Err(error) if error.kind() == std::io::ErrorKind::TimedOut => {
                return Err(Outcome::Timeout);
            }
            Err(_) => {}
        }
    }
    Err(Outcome::Unreachable)
}

/// Connects through every jump server to the target, giving each server its own `timeout`.
pub(crate) fn session_with_timeout(
    home: &Path,
    plan: &Plan,
    passphrases: &Passphrases,
    timeout: Duration,
) -> Result<Connection, Outcome> {
    let servers: Vec<_> = plan.jumps.iter().chain([&plan.target]).collect();
    let keys = servers
        .iter()
        .map(|server| private_key(home, server, passphrases).map_err(|problem| at(server, problem)))
        .collect::<Result<Vec<_>, _>>()?;
    let hosts = known_hosts::load(home)?;
    let started = Instant::now();
    let deadline = started + timeout * servers.len() as u32;
    let first = servers[0];
    let stream = dial(&first.host, first.port, started + timeout, first.accepts)
        .map_err(|problem| at(first, problem))?;
    let mut machine = stream
        .peer_addr()
        .map_err(|_| Outcome::Unreachable)?
        .to_string();
    let watchdog = stream.try_clone().map_err(|_| Outcome::Unreachable)?;
    let shared = stream.try_clone().map_err(|_| Outcome::Unreachable)?;
    let (done, wait) = mpsc::channel::<()>();
    std::thread::spawn(move || {
        if wait
            .recv_timeout(deadline.saturating_duration_since(Instant::now()))
            .is_err()
        {
            let _ = watchdog.shutdown(Shutdown::Both);
        }
    });
    let result = (|| {
        let mut wire = stream.try_clone().map_err(|_| Outcome::Unreachable)?;
        let mut session = sign_in(stream, first, &keys[0], &hosts, timeout)
            .map_err(|problem| at(first, problem))?;
        for (index, server) in servers.iter().enumerate().skip(1) {
            let stream = tunnel::open(session, wire, server).map_err(|problem| {
                let refuses = matches!(problem, Outcome::ForwardingDenied);
                at(servers[if refuses { index - 1 } else { index }], problem)
            })?;
            wire = stream.try_clone().map_err(|_| Outcome::Unreachable)?;
            session = sign_in(stream, server, &keys[index], &hosts, timeout)
                .map_err(|problem| at(server, problem))?;
            machine.push('>');
            machine.push_str(&known_hosts::address(&server.host, server.port));
        }
        Ok(Connection {
            session,
            stream: shared,
            machine,
        })
    })();
    let _ = done.send(());
    if Instant::now() >= deadline {
        return Err(Outcome::Timeout);
    }
    result
}

fn at(server: &Server, problem: Outcome) -> Outcome {
    match &server.jump {
        Some(name) => problem.at_jump(name),
        None => problem,
    }
}

fn private_key(
    home: &Path,
    server: &Server,
    passphrases: &Passphrases,
) -> Result<Zeroizing<String>, Outcome> {
    let (file, mut key) = probe::load(&server.key).map_err(|_| Outcome::IdentityUnavailable)?;
    if !protected(&file, 0o077) {
        return Err(Outcome::IdentityUnprotected);
    }
    let key = String::from_utf8(std::mem::take(&mut *key))
        .map(Zeroizing::new)
        .map_err(|_| Outcome::IdentityUnsupported)?;
    let mut entry = probe::empty(String::new());
    probe::classify(key.trim(), &mut entry);
    match (entry.kind, entry.status) {
        (KeyKind::Private, KeyStatus::Available) => Ok(key),
        (KeyKind::Private, KeyStatus::Locked) => passphrases.open(home, &server.key, key.trim()),
        _ => Err(Outcome::IdentityUnsupported),
    }
}

/// Starts SSH on an open socket, verifies the server and signs in with its one key.
fn sign_in(
    stream: TcpStream,
    server: &Server,
    key: &str,
    hosts: &str,
    timeout: Duration,
) -> Result<Session, Outcome> {
    let mut session = Session::new().map_err(|_| Outcome::Unsupported)?;
    let address = known_hosts::address(&server.host, server.port);
    known_hosts::prefer_saved(&session, hosts, &address)?;
    session.set_tcp_stream(stream);
    session.set_timeout(timeout.as_millis().min(u32::MAX as u128) as u32);
    session.handshake().map_err(|error| match error.code() {
        ssh2::ErrorCode::Session(-9 | -30) => Outcome::Timeout,
        _ => Outcome::Unreachable,
    })?;
    let (host_key, _) = session.host_key().ok_or(Outcome::HostKey)?;
    let check = known_hosts::check(&session, hosts, &address, host_key)?;
    if !matches!(check, CheckResult::Match) {
        let mut presented = ServerKey::new(address, host_key).ok_or(Outcome::HostKey)?;
        presented.hashed = server.hash_known_hosts;
        return Err(match check {
            CheckResult::Mismatch => {
                Outcome::ChangedHostKey(Box::new(known_hosts::changed(&session, hosts, presented)?))
            }
            CheckResult::NotFound => Outcome::UnknownHost(presented),
            _ => Outcome::HostKey,
        });
    }
    session
        .userauth_pubkey_memory(&server.user, None, key, None)
        .map_err(|error| match error.code() {
            ssh2::ErrorCode::Session(-9 | -30) => Outcome::Timeout,
            ssh2::ErrorCode::Session(-16 | -33 | -48) => Outcome::IdentityUnsupported,
            _ => Outcome::Authentication,
        })?;
    if !session.authenticated() {
        return Err(Outcome::Authentication);
    }
    Ok(session)
}

#[cfg(unix)]
pub(super) fn protected(file: &std::fs::File, forbidden: u32) -> bool {
    use std::os::unix::fs::MetadataExt;

    let Ok(meta) = file.metadata() else {
        return false;
    };
    if meta.uid() != rustix::process::geteuid().as_raw() || meta.mode() & forbidden != 0 {
        return false;
    }
    #[cfg(target_os = "macos")]
    if !crate::domains::hosts::no_grants(file) {
        return false;
    }
    true
}

#[cfg(not(unix))]
pub(super) fn protected(_: &std::fs::File, _: u32) -> bool {
    false
}
