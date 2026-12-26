use ssh2::{BlockDirections, Channel, ErrorCode, Session};
use std::io::{self, ErrorKind, Read, Write};
use std::net::{Shutdown, TcpStream};
use std::os::fd::OwnedFd;
use std::os::unix::net::UnixStream;

use rustix::event::{PollFd, PollFlags, poll};
use rustix::io::Errno;

use super::{Outcome, Server};

/// Asks a signed-in jump server to connect to the next one, and returns the socket that reaches
/// it. `wire` is the socket of the jump server's own session.
pub(super) fn open(session: Session, wire: TcpStream, next: &Server) -> Result<TcpStream, Outcome> {
    let channel = session
        .channel_direct_tcpip(&next.host, next.port, None)
        .map_err(|error| match error.code() {
            ErrorCode::Session(-9 | -30) => Outcome::Timeout,
            ErrorCode::Session(-21) if error.message().contains("prohibited") => {
                Outcome::ForwardingDenied
            }
            _ => Outcome::Unreachable,
        })?;
    // libssh2 needs a real socket for the next session.
    let (near, far) = UnixStream::pair().map_err(|_| Outcome::Unreachable)?;
    far.set_nonblocking(true)
        .map_err(|_| Outcome::Unreachable)?;
    session.set_blocking(false);
    std::thread::spawn(move || {
        let _ = relay(&session, channel, &wire, &far);
        // Ending one server ends the ones before it, down to the first connection.
        let _ = wire.shutdown(Shutdown::Both);
    });
    Ok(TcpStream::from(OwnedFd::from(near)))
}

/// Bytes on their way to one side. More are only read once these are gone.
struct Buffer {
    bytes: Box<[u8]>,
    start: usize,
    end: usize,
}

impl Buffer {
    fn new() -> Self {
        Self {
            bytes: vec![0; 32 * 1024].into(),
            start: 0,
            end: 0,
        }
    }

    fn is_empty(&self) -> bool {
        self.start == self.end
    }

    /// False at the end of the stream.
    fn fill(&mut self, from: &mut impl Read) -> io::Result<bool> {
        if !self.is_empty() {
            return Ok(true);
        }
        match from.read(&mut self.bytes) {
            Ok(0) => Ok(false),
            Ok(count) => {
                (self.start, self.end) = (0, count);
                Ok(true)
            }
            Err(error) if waits(&error) => Ok(true),
            Err(error) => Err(error),
        }
    }

    /// True when some bytes left. A blocked libssh2 write must be repeated with the same bytes,
    /// which stay here until sent.
    fn drain(&mut self, to: &mut impl Write) -> io::Result<bool> {
        let start = self.start;
        while !self.is_empty() {
            match to.write(&self.bytes[self.start..self.end]) {
                // The other side has no room for now.
                Ok(0) => break,
                Ok(count) => self.start += count,
                Err(error) if waits(&error) => break,
                Err(error) => return Err(error),
            }
        }
        Ok(self.start > start)
    }
}

fn waits(error: &io::Error) -> bool {
    matches!(error.kind(), ErrorKind::WouldBlock | ErrorKind::Interrupted)
}

/// Copies both ways until either side ends.
fn relay(
    session: &Session,
    mut channel: Channel,
    wire: &TcpStream,
    mut local: &UnixStream,
) -> io::Result<()> {
    let (mut up, mut down) = (Buffer::new(), Buffer::new());
    loop {
        if !up.fill(&mut local)? {
            return Ok(());
        }
        up.drain(&mut channel)?;
        let open = down.fill(&mut channel)?;
        let delivered = down.drain(&mut local)?;
        if !open {
            return Ok(());
        }
        // libssh2 may hold more bytes that already left the socket, so polling could wait forever.
        if delivered {
            continue;
        }

        let blocked = matches!(
            session.block_directions(),
            BlockDirections::Outbound | BlockDirections::Both
        );
        let mut wire_events = PollFlags::empty();
        let mut local_events = PollFlags::empty();
        // Sending also reads, because the server may have to allow more bytes first.
        wire_events.set(
            PollFlags::IN,
            down.is_empty() || (!up.is_empty() && !blocked),
        );
        wire_events.set(PollFlags::OUT, blocked);
        local_events.set(PollFlags::IN, up.is_empty());
        local_events.set(PollFlags::OUT, !down.is_empty());
        let mut sides = [
            PollFd::new(wire, wire_events),
            PollFd::new(&local, local_events),
        ];
        match poll(&mut sides, None) {
            Ok(_) | Err(Errno::INTR) => {}
            Err(error) => return Err(error.into()),
        }
        let ended = |side: &PollFd| {
            side.revents()
                .intersects(PollFlags::HUP | PollFlags::ERR | PollFlags::NVAL)
                && !side.revents().contains(PollFlags::IN)
        };
        if sides.iter().any(ended) {
            return Ok(());
        }
    }
}
