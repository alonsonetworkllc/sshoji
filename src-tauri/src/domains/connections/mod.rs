use serde::Serialize;

#[cfg(all(test, unix))]
pub(crate) mod fixture;
#[cfg(all(test, unix))]
mod inheritance_tests;
pub(crate) mod known_hosts;
#[cfg(all(test, unix))]
mod loopback_tests;
pub(crate) mod planner;
#[cfg(all(test, unix))]
mod tests;
pub(crate) mod transport;
pub mod use_cases;
#[cfg(all(test, unix))]
use crate::domains::hosts::{
    types::{BlockSession, HostDraft},
    use_cases::{preview, read},
};
#[cfg(all(test, unix))]
use planner::plan;
#[cfg(all(test, unix))]
use use_cases::test_connection::{execute, execute_draft};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Outcome {
    Success,
    Stale,
    Unsupported,
    UnsupportedDirective(&'static str),
    UnsupportedOption,
    UntrustedConfig,
    AmbiguousTarget,
    ConditionalConfig,
    MissingUser,
    InvalidTarget,
    InvalidPort,
    MissingIdentity,
    MultipleIdentities,
    UnresolvedIdentity,
    IdentityNotAssigned,
    IdentityUnavailable,
    IdentityUnprotected,
    IdentityUnsupported,
    MissingSshFolder,
    Unreachable,
    Timeout,
    /// known_hosts cannot be read safely, so it cannot confirm any server.
    HostKey,
    UnknownHost(known_hosts::ServerKey),
    /// known_hosts holds another key for this server.
    ChangedHostKey,
    Authentication,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TrustError {
    /// The address has presented another key since, or never presented this one.
    Expired,
    Changed,
    Failed,
}

/// Reasons to leave a saved host alone that hold whatever the connection is for.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Refusal {
    Stale,
    UntrustedConfig,
    AmbiguousTarget,
    ConditionalConfig,
    InvalidTarget,
    InvalidPort,
}

impl From<Refusal> for Outcome {
    fn from(refusal: Refusal) -> Self {
        match refusal {
            Refusal::Stale => Self::Stale,
            Refusal::UntrustedConfig => Self::UntrustedConfig,
            Refusal::AmbiguousTarget => Self::AmbiguousTarget,
            Refusal::ConditionalConfig => Self::ConditionalConfig,
            Refusal::InvalidTarget => Self::InvalidTarget,
            Refusal::InvalidPort => Self::InvalidPort,
        }
    }
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum PingOutcome {
    /// Whole milliseconds, at least 1.
    Reachable(u64),
    Unreachable,
    Timeout,
    Proxied,
    #[serde(untagged)]
    Refused(Refusal),
}

impl From<Refusal> for PingOutcome {
    fn from(refusal: Refusal) -> Self {
        Self::Refused(refusal)
    }
}
