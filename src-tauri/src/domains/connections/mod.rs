use serde::Serialize;

#[cfg(all(test, unix))]
pub(crate) mod fixture;
#[cfg(all(test, unix))]
mod inheritance_tests;
pub(crate) mod known_hosts;
#[cfg(all(test, unix))]
mod loopback_tests;
mod options;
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
    ChangedHostKey(Box<known_hosts::ChangedKey>),
    Authentication,
    /// The private key at this path needs a passphrase that sshoji does not have yet.
    LockedIdentity(String),
    /// The jump server signed sshoji in but does not let it continue to other servers.
    ForwardingDenied,
    JumpLoop,
    Jump {
        server: String,
        problem: Box<Outcome>,
    },
}

impl Outcome {
    /// Names the jump server that has a problem. A question about a server key or a private key
    /// already names its own subject, and the user answers it the same way for every server.
    fn at_jump(self, server: &str) -> Self {
        match self {
            Self::UnknownHost(_) | Self::ChangedHostKey(_) | Self::LockedIdentity(_) => self,
            problem => Self::Jump {
                server: server.into(),
                problem: Box::new(problem),
            },
        }
    }
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum TrustError {
    /// The address has presented another key since, or never presented this one.
    Expired,
    Changed,
    Failed,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UnlockError {
    /// No connection has asked for this key's passphrase.
    Expired,
    Wrong,
    Unsupported,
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
