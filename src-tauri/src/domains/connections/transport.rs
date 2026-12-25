use super::{Outcome, planner::Plan};
use crate::domains::keys::{
    probe,
    types::{Kind as KeyKind, Status as KeyStatus},
};
use ssh2::{CheckResult, KnownHostFileKind, Session};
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
    let hosts = load_hosts(home)?;
    let hosts = std::str::from_utf8(&hosts).map_err(|_| Outcome::HostKey)?;
    if hosts.lines().any(|line| line.trim_start().starts_with('@')) {
        return Err(Outcome::HostKey);
    }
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
        session.set_tcp_stream(stream);
        session.set_timeout(timeout.as_millis().min(u32::MAX as u128) as u32);
        session.handshake().map_err(|error| match error.code() {
            ssh2::ErrorCode::Session(-9 | -30) => Outcome::Timeout,
            _ => Outcome::Unreachable,
        })?;
        let (host_key, _) = session.host_key().ok_or(Outcome::HostKey)?;
        let mut known = session.known_hosts().map_err(|_| Outcome::HostKey)?;
        for line in hosts
            .lines()
            .filter(|line| !line.trim().is_empty() && !line.trim_start().starts_with('#'))
        {
            known
                .read_str(line, KnownHostFileKind::OpenSSH)
                .map_err(|_| Outcome::HostKey)?;
        }
        // check_port also trusts bare names on nonstandard ports.
        let port_label;
        let label = if plan.port == 22 {
            &plan.host
        } else {
            port_label = format!("[{}]:{}", plan.host, plan.port);
            &port_label
        };
        if !matches!(known.check(label, host_key), CheckResult::Match) {
            return Err(Outcome::HostKey);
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
fn protected(file: &std::fs::File, forbidden: u32) -> bool {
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
fn protected(_: &std::fs::File, _: u32) -> bool {
    false
}

#[cfg(unix)]
pub(super) fn load_hosts(home: &Path) -> Result<Vec<u8>, Outcome> {
    use rustix::fs::{Mode, OFlags, open, openat};
    use std::io::Read;
    use std::os::unix::fs::MetadataExt;
    use std::path::Component;

    const MAX_BYTES: u64 = 256 * 1024;
    let flags = OFlags::RDONLY | OFlags::NOFOLLOW | OFlags::NONBLOCK | OFlags::CLOEXEC;
    if !home.is_absolute() {
        return Err(Outcome::HostKey);
    }
    let mut dir = std::fs::File::from(
        open("/", flags | OFlags::DIRECTORY, Mode::empty()).map_err(|_| Outcome::HostKey)?,
    );
    for component in home.components() {
        match component {
            Component::RootDir => {}
            Component::Normal(name) => {
                dir = openat(&dir, name, flags | OFlags::DIRECTORY, Mode::empty())
                    .map_err(|_| Outcome::HostKey)?
                    .into();
            }
            _ => return Err(Outcome::HostKey),
        }
    }
    let dir: std::fs::File = openat(&dir, ".ssh", flags | OFlags::DIRECTORY, Mode::empty())
        .map_err(|_| Outcome::HostKey)?
        .into();
    if !protected(&dir, 0o022) {
        return Err(Outcome::HostKey);
    }
    let file: std::fs::File = openat(&dir, "known_hosts", flags | OFlags::NOCTTY, Mode::empty())
        .map_err(|error| {
            if error == rustix::io::Errno::NOENT {
                Outcome::MissingKnownHosts
            } else {
                Outcome::HostKey
            }
        })?
        .into();
    let meta = file.metadata().map_err(|_| Outcome::HostKey)?;
    if !meta.is_file() || meta.nlink() != 1 || meta.len() > MAX_BYTES || !protected(&file, 0o022) {
        return Err(Outcome::HostKey);
    }
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    (&file)
        .take(MAX_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| Outcome::HostKey)?;
    if bytes.len() as u64 > MAX_BYTES || !protected(&dir, 0o022) || !protected(&file, 0o022) {
        return Err(Outcome::HostKey);
    }
    Ok(bytes)
}

#[cfg(not(unix))]
fn load_hosts(_: &Path) -> Result<Vec<u8>, Outcome> {
    Err(Outcome::HostKey)
}
