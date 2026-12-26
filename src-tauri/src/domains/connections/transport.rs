use super::{
    Outcome,
    known_hosts::{self, ServerKey},
    planner::Plan,
};
use crate::domains::keys::{
    probe,
    types::{Kind as KeyKind, Status as KeyStatus},
};
use ssh2::{CheckResult, Session};
use std::net::{Shutdown, TcpStream, ToSocketAddrs};
use std::path::Path;
use std::sync::mpsc;
use std::time::{Duration, Instant};
const TIMEOUT: Duration = Duration::from_secs(10);

/// The stream shares the session's socket, so its owner can end a session that stopped answering.
pub(crate) struct Connection {
    pub(crate) session: Session,
    pub(crate) stream: TcpStream,
}

pub(crate) fn authenticated_session(home: &Path, plan: &Plan) -> Result<Connection, Outcome> {
    session_with_timeout(home, plan, TIMEOUT)
}

/// Resolves the name and opens one connection, trying its addresses in order.
pub(super) fn dial(host: &str, port: u16, deadline: Instant) -> Result<TcpStream, Outcome> {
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
    for address in addresses {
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

pub(crate) fn session_with_timeout(
    home: &Path,
    plan: &Plan,
    timeout: Duration,
) -> Result<Connection, Outcome> {
    let (file, key) = probe::load(&plan.key).map_err(|_| Outcome::IdentityUnavailable)?;
    if !protected(&file, 0o077) {
        return Err(Outcome::IdentityUnprotected);
    }
    let key = std::str::from_utf8(&key).map_err(|_| Outcome::IdentityUnsupported)?;
    let mut entry = probe::empty(String::new());
    probe::classify(key.trim(), &mut entry);
    if entry.kind != KeyKind::Private || entry.status != KeyStatus::Available {
        return Err(Outcome::IdentityUnsupported);
    }
    let hosts = known_hosts::load(home)?;
    let deadline = Instant::now() + timeout;
    let stream = dial(&plan.host, plan.port, deadline)?;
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
        let mut session = Session::new().map_err(|_| Outcome::Unsupported)?;
        let address = known_hosts::address(&plan.host, plan.port);
        known_hosts::prefer_saved(&session, &hosts, &address)?;
        session.set_tcp_stream(stream);
        session.set_timeout(timeout.as_millis().min(u32::MAX as u128) as u32);
        session.handshake().map_err(|error| match error.code() {
            ssh2::ErrorCode::Session(-9 | -30) => Outcome::Timeout,
            _ => Outcome::Unreachable,
        })?;
        let (host_key, _) = session.host_key().ok_or(Outcome::HostKey)?;
        match known_hosts::check(&session, &hosts, &address, host_key)? {
            CheckResult::Match => {}
            CheckResult::Mismatch => return Err(Outcome::ChangedHostKey),
            CheckResult::NotFound => {
                return Err(ServerKey::new(address, host_key)
                    .map_or(Outcome::HostKey, Outcome::UnknownHost));
            }
            CheckResult::Failure => return Err(Outcome::HostKey),
        }
        session
            .userauth_pubkey_memory(&plan.user, None, key, None)
            .map_err(|error| match error.code() {
                ssh2::ErrorCode::Session(-9 | -30) => Outcome::Timeout,
                ssh2::ErrorCode::Session(-16 | -33 | -48) => Outcome::IdentityUnsupported,
                _ => Outcome::Authentication,
            })?;
        if !session.authenticated() {
            return Err(Outcome::Authentication);
        }
        Ok(Connection {
            session,
            stream: shared,
        })
    })();
    let _ = done.send(());
    if Instant::now() >= deadline {
        return Err(Outcome::Timeout);
    }
    result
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
