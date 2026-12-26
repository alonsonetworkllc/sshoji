use super::{Outcome, PingOutcome, Refusal, options};
use crate::domains::hosts::selection::{applies, literal_path};
use crate::domains::hosts::types::{DeclaredOption, HostBlock, HostReport, Kind, Name, Status};
use std::net::SocketAddr;
use std::path::{Path, PathBuf};

#[derive(Debug)]
pub(crate) struct Plan {
    /// In the order to connect through them.
    pub(super) jumps: Vec<Server>,
    pub(super) target: Server,
}

#[derive(Debug)]
pub(crate) struct Server {
    /// The jump server as written in ProxyJump. None for the host itself.
    pub(super) jump: Option<String>,
    pub(super) host: String,
    pub(super) user: String,
    pub(super) port: u16,
    pub(super) key: PathBuf,
    /// Set by AddressFamily.
    pub(super) accepts: fn(&SocketAddr) -> bool,
    pub(super) hash_known_hosts: bool,
}

impl Server {
    fn is(&self, other: &Self) -> bool {
        self.host == other.host && self.port == other.port && self.user == other.user
    }
}

/// One `[user@]host[:port]` of a ProxyJump list.
struct Jump<'a> {
    name: &'a str,
    user: Option<&'a str>,
    host: &'a str,
    port: Option<u16>,
}

impl<'a> Jump<'a> {
    fn parse(text: &'a str) -> Option<Self> {
        let name = text.strip_prefix("ssh://").unwrap_or(text);
        // The name is shown to the user, and this also refuses tokens such as %h.
        let plain = |byte: u8| byte.is_ascii_alphanumeric() || b".-_@:[]".contains(&byte);
        if !name.bytes().all(plain) {
            return None;
        }
        let (user, address) = match name.rsplit_once('@') {
            Some((user, address)) => (Some(user), address),
            None => (None, name),
        };
        let (host, port) = if let Some(bracketed) = address.strip_prefix('[') {
            let (host, rest) = bracketed.split_once(']')?;
            match rest {
                "" => (host, None),
                _ => (host, Some(rest.strip_prefix(':')?)),
            }
        } else {
            match address.split_once(':') {
                Some((host, port)) => (host, Some(port)),
                None => (address, None),
            }
        };
        if host.is_empty() || user.is_some_and(str::is_empty) {
            return None;
        }
        let port = match port {
            Some(port) => Some(port.parse().ok().filter(|port| *port != 0)?),
            None => None,
        };
        Some(Self {
            name,
            user,
            host,
            port,
        })
    }
}

/// One literal alias and the blocks that apply to it, in source order.
struct Target<'a> {
    alias: &'a str,
    blocks: Vec<&'a HostBlock>,
}

impl<'a> Target<'a> {
    fn select(report: &'a HostReport, revision: &str, row: usize) -> Result<Self, Refusal> {
        if report.revision != revision {
            return Err(Refusal::Stale);
        }
        if report.status != Status::Ready
            || !report.trusted_sources
            || !report.diagnostics.is_empty()
        {
            return Err(Refusal::UntrustedConfig);
        }
        let target = report.blocks.get(row).ok_or(Refusal::Stale)?;
        if target.kind != Kind::Host || target.aliases.len() != 1 || !target.conditions.is_empty() {
            return Err(Refusal::AmbiguousTarget);
        }
        let alias = &target.aliases[0];
        if alias.is_empty() || alias.contains(['*', '?', '!']) {
            return Err(Refusal::AmbiguousTarget);
        }
        if report
            .blocks
            .iter()
            .any(|block| block.kind == Kind::Match || !block.conditions.is_empty())
        {
            return Err(Refusal::ConditionalConfig);
        }
        Ok(Self::named(report, alias))
    }

    fn named(report: &'a HostReport, alias: &'a str) -> Self {
        let blocks = report
            .blocks
            .iter()
            .filter(|block| applies(block, alias))
            .collect();
        Self { alias, blocks }
    }

    fn directives(&self) -> impl Iterator<Item = &'a DeclaredOption> {
        self.blocks.iter().flat_map(|block| &block.directives)
    }

    /// OpenSSH keeps the first of the two options and ignores later ones, even after `none`.
    fn proxy(&self) -> Option<&'a DeclaredOption> {
        self.directives().find(|option| is_proxy(option))
    }

    /// The ProxyJump list to connect through, if any.
    fn jumps(&self) -> Result<Option<&'a str>, Outcome> {
        let Some(option) = self.proxy() else {
            return Ok(None);
        };
        match option.arguments.as_slice() {
            [value] if value.eq_ignore_ascii_case("none") => Ok(None),
            [value] if option.name.eq_ignore_ascii_case("ProxyJump") => Ok(Some(value)),
            _ => Err(options::refuse(option)),
        }
    }

    /// The first value of an option, which is the one OpenSSH uses.
    fn option(&self, name: &str) -> Option<&'a DeclaredOption> {
        self.directives()
            .find(|option| option.name.eq_ignore_ascii_case(name))
    }

    fn has(&self, name: &str, value: &str) -> bool {
        self.option(name)
            .and_then(|option| option.arguments.first())
            .is_some_and(|argument| argument.eq_ignore_ascii_case(value))
    }

    /// Fails when an option asks for something sshoji would not do.
    fn check_options(&self) -> Result<(), Outcome> {
        let refused = self.directives().find(|option| {
            !is_proxy(option)
                && !options::supported(option)
                && self
                    .option(&option.name)
                    .is_some_and(|first| std::ptr::eq(first, *option))
        });
        refused.map_or(Ok(()), |option| Err(options::refuse(option)))
    }

    fn first(&self, name: Name) -> Option<&'a str> {
        self.blocks
            .iter()
            .flat_map(|block| &block.settings)
            .find(|setting| setting.name == name)
            .map(|setting| setting.value.as_str())
    }

    fn address(&self) -> Result<(&'a str, u16), Refusal> {
        let port = match self.first(Name::Port) {
            Some(value) => value
                .parse::<u16>()
                .ok()
                .filter(|p| *p != 0)
                .ok_or(Refusal::InvalidPort)?,
            None => 22,
        };
        let host = self.first(Name::HostName).unwrap_or(self.alias);
        if !literal(host) {
            return Err(Refusal::InvalidTarget);
        }
        Ok((host, port))
    }

    /// The server to sign in to. A jump server can carry its own user and port.
    fn server(
        &self,
        home: &Path,
        selected: Option<&str>,
        jump: Option<&Jump>,
    ) -> Result<Server, Outcome> {
        self.check_options()?;
        let user = jump
            .and_then(|jump| jump.user)
            .or_else(|| self.first(Name::User))
            .ok_or(Outcome::MissingUser)?;
        let (host, port) = self.address()?;
        if !literal(user) {
            return Err(Outcome::InvalidTarget);
        }
        let identities: Vec<_> = self
            .blocks
            .iter()
            .flat_map(|block| &block.settings)
            .filter(|s| s.name == Name::IdentityFile)
            .collect();
        let keys: Vec<_> = identities
            .iter()
            .filter_map(|s| literal_path(home, &s.value))
            .collect();
        let key = match selected {
            Some(value) => {
                let path = literal_path(home, value).ok_or(Outcome::UnresolvedIdentity)?;
                keys.into_iter()
                    .find(|key| *key == path)
                    .ok_or(Outcome::IdentityNotAssigned)?
            }
            None if identities.is_empty() => return Err(Outcome::MissingIdentity),
            None if identities.len() > 1 => return Err(Outcome::MultipleIdentities),
            None => keys.into_iter().next().ok_or(Outcome::UnresolvedIdentity)?,
        };
        let accepts: fn(&SocketAddr) -> bool = if self.has("AddressFamily", "inet") {
            SocketAddr::is_ipv4
        } else if self.has("AddressFamily", "inet6") {
            SocketAddr::is_ipv6
        } else {
            |_| true
        };
        Ok(Server {
            jump: jump.map(|jump| jump.name.into()),
            host: host.into(),
            user: user.into(),
            port: jump.and_then(|jump| jump.port).unwrap_or(port),
            key,
            accepts,
            hash_known_hosts: self.has("HashKnownHosts", "yes")
                || self.has("HashKnownHosts", "true"),
        })
    }
}

fn is_proxy(option: &DeclaredOption) -> bool {
    option.name.eq_ignore_ascii_case("ProxyJump")
        || option.name.eq_ignore_ascii_case("ProxyCommand")
}

fn literal(value: &str) -> bool {
    !value.is_empty() && !value.contains(['%', ' ', '\n', '\r', '\0'])
}

/// The host and port to reach directly, whatever else the configuration asks for.
pub(super) fn endpoint<'a>(
    report: &'a HostReport,
    revision: &str,
    row: usize,
) -> Result<(&'a str, u16), PingOutcome> {
    let target = Target::select(report, revision, row)?;
    if target.proxy().is_some_and(|option| option.value.is_none()) {
        return Err(PingOutcome::Proxied);
    }
    Ok(target.address()?)
}

// Fail closed when the static report cannot establish a single target and key.
pub(crate) fn plan(
    home: &Path,
    report: &HostReport,
    revision: &str,
    row: usize,
    selected: Option<&str>,
) -> Result<Plan, Outcome> {
    let selection = Target::select(report, revision, row)?;
    let mut list = selection.jumps()?;
    let target = selection.server(home, selected, None)?;
    let mut jumps: Vec<Server> = Vec::new();
    while let Some(names) = list.take() {
        let mut reached = Vec::new();
        for (position, name) in names.split(',').enumerate() {
            let jump = Jump::parse(name).ok_or(Outcome::UnsupportedDirective("ProxyJump"))?;
            let host = Target::named(report, jump.host);
            let at_jump = |problem: Outcome| problem.at_jump(jump.name);
            // OpenSSH reaches each server through the one before it in the list, so only the first
            // one uses the ProxyJump of its own configuration.
            if position == 0 {
                list = host.jumps().map_err(at_jump)?;
            }
            let server = host.server(home, None, Some(&jump)).map_err(at_jump)?;
            if [&target]
                .into_iter()
                .chain(&jumps)
                .chain(&reached)
                .any(|other| other.is(&server))
            {
                return Err(Outcome::JumpLoop);
            }
            reached.push(server);
        }
        reached.append(&mut jumps);
        jumps = reached;
    }
    Ok(Plan { jumps, target })
}
