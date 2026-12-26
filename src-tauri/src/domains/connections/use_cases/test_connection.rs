use std::path::Path;

use super::super::{Outcome, planner, transport};
use super::unlock_key::Passphrases;
use crate::domains::hosts::types::{BlockSession, EditError, HostReport};
use crate::domains::hosts::use_cases::{preview, read};

pub fn execute(
    passphrases: &Passphrases,
    home: &Path,
    revision: &str,
    row: usize,
    path: Option<&str>,
) -> Outcome {
    connect(passphrases, home, &read::execute(home), revision, row, path)
}

/// Test the configuration a save would produce, without writing it.
pub fn execute_draft(passphrases: &Passphrases, home: &Path, session: &BlockSession) -> Outcome {
    match preview::draft(home, session) {
        Ok((report, row)) => connect(passphrases, home, &report, &session.revision, row, None),
        // Without ~/.ssh the config cannot be re-read. Saving the host creates it.
        Err(EditError::Stale) if !home.join(".ssh").exists() => Outcome::MissingSshFolder,
        Err(EditError::Stale) => Outcome::Stale,
        Err(EditError::InvalidPort) => Outcome::InvalidPort,
        Err(EditError::InvalidIdentity) => Outcome::UnresolvedIdentity,
        Err(EditError::InvalidAlias | EditError::InvalidDestination | EditError::InvalidUser) => {
            Outcome::InvalidTarget
        }
        Err(_) => Outcome::Unsupported,
    }
}

fn connect(
    passphrases: &Passphrases,
    home: &Path,
    report: &HostReport,
    revision: &str,
    row: usize,
    path: Option<&str>,
) -> Outcome {
    match planner::plan(home, report, revision, row, path)
        .and_then(|plan| transport::authenticated_session(home, &plan, passphrases))
    {
        Ok(_) => Outcome::Success,
        Err(outcome) => outcome,
    }
}
