use super::Outcome;
use crate::domains::hosts::selection::{applies, literal_path};
use crate::domains::hosts::types::{HostReport, Kind, Name, Status};
use std::path::{Path, PathBuf};
#[derive(Debug)]
pub(crate) struct Plan {
    pub(super) host: String,
    pub(super) user: String,
    pub(super) port: u16,
    pub(super) key: PathBuf,
}

// Fail closed when the static report cannot establish a single target and key.
pub(crate) fn plan(
    home: &Path,
    report: &HostReport,
    revision: &str,
    row: usize,
    selected: Option<&str>,
) -> Result<Plan, Outcome> {
    if report.revision != revision {
        return Err(Outcome::Stale);
    }
    if report.status != Status::Ready || !report.trusted_sources || !report.diagnostics.is_empty() {
        return Err(Outcome::UntrustedConfig);
    }
    let target = report.blocks.get(row).ok_or(Outcome::Stale)?;
    if target.kind != Kind::Host || target.aliases.len() != 1 || !target.conditions.is_empty() {
        return Err(Outcome::AmbiguousTarget);
    }
    let alias = &target.aliases[0];
    if alias.is_empty() || alias.contains(['*', '?', '!']) {
        return Err(Outcome::AmbiguousTarget);
    }
    if report
        .blocks
        .iter()
        .any(|block| block.kind == Kind::Match || !block.conditions.is_empty())
    {
        return Err(Outcome::ConditionalConfig);
    }
    let applicable: Vec<_> = report
        .blocks
        .iter()
        .filter(|block| applies(block, alias))
        .collect();
    if let Some(directive) =
        applicable
            .iter()
            .flat_map(|block| &block.directives)
            .find(|directive| {
                !directive.name.eq_ignore_ascii_case("ServerAliveInterval")
                    && !directive.name.eq_ignore_ascii_case("ServerAliveCountMax")
            })
    {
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
    let first = |name| {
        applicable
            .iter()
            .flat_map(|block| &block.settings)
            .find(|setting| setting.name == name)
            .map(|setting| setting.value.as_str())
    };
    let host = first(Name::HostName).unwrap_or(alias);
    let user = first(Name::User).ok_or(Outcome::MissingUser)?;
    let port = match first(Name::Port) {
        Some(value) => value
            .parse::<u16>()
            .ok()
            .filter(|p| *p != 0)
            .ok_or(Outcome::InvalidPort)?,
        None => 22,
    };
    if host.is_empty()
        || user.is_empty()
        || host.contains(['%', ' ', '\n', '\r', '\0'])
        || user.contains(['%', ' ', '\n', '\r', '\0'])
    {
        return Err(Outcome::InvalidTarget);
    }
    let identities: Vec<_> = applicable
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
