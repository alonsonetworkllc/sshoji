use serde::Serialize;

#[cfg(all(test, unix))]
pub(crate) mod fixture;
#[cfg(all(test, unix))]
mod inheritance_tests;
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
    MissingKnownHosts,
    Unreachable,
    Timeout,
    HostKey,
    Authentication,
}
