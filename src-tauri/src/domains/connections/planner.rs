use super::{Outcome, PingOutcome, Refusal};
use crate::domains::hosts::selection::{applies, literal_path};
use crate::domains::hosts::types::{DeclaredOption, HostBlock, HostReport, Kind, Name, Status};
use std::path::{Path, PathBuf};
#[derive(Debug)]
pub(crate) struct Plan {
    pub(super) host: String,
    pub(super) user: String,
    pub(super) port: u16,
    pub(super) key: PathBuf,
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
        let blocks = report
            .blocks
            .iter()
            .filter(|block| applies(block, alias))
            .collect();
        Ok(Self { alias, blocks })
    }

    fn directives(&self) -> impl Iterator<Item = &'a DeclaredOption> {
        self.blocks.iter().flat_map(|block| &block.directives)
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
    // OpenSSH keeps the first of the two options and ignores later ones, even after `none`.
    let proxy = target.directives().find(|directive| {
        directive.name.eq_ignore_ascii_case("ProxyJump")
            || directive.name.eq_ignore_ascii_case("ProxyCommand")
    });
    if proxy.is_some_and(|directive| directive.value.is_none()) {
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
    let target = Target::select(report, revision, row)?;
    if let Some(directive) = target.directives().find(|directive| {
        !directive.name.eq_ignore_ascii_case("ServerAliveInterval")
            && !directive.name.eq_ignore_ascii_case("ServerAliveCountMax")
    }) {
        // Only return known option names, never arbitrary configuration text.
        let name = [
            "ProxyCommand",
            "ProxyJump",
            "LocalCommand",
            "PermitLocalCommand",
            "RemoteCommand",
            "IdentityAgent",
            "IdentitiesOnly",
            "ForwardAgent",
            "ForwardX11",
            "LocalForward",
            "RemoteForward",
            "DynamicForward",
            "UserKnownHostsFile",
            "GlobalKnownHostsFile",
            "StrictHostKeyChecking",
            "CertificateFile",
            "HostKeyAlias",
            "CanonicalizeHostname",
        ]
        .into_iter()
        .find(|name| directive.name.eq_ignore_ascii_case(name));
        return Err(match name {
            Some(name) => Outcome::UnsupportedDirective(name),
            None => Outcome::UnsupportedOption,
        });
    }
    let user = target.first(Name::User).ok_or(Outcome::MissingUser)?;
    let (host, port) = target.address()?;
    if !literal(user) {
        return Err(Outcome::InvalidTarget);
    }
    let identities: Vec<_> = target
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
    Ok(Plan {
        host: host.into(),
        user: user.into(),
        port,
        key,
    })
}
