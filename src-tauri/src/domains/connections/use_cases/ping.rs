use std::path::Path;
use std::time::{Duration, Instant};

use super::super::{Outcome, PingOutcome, planner, transport};
use crate::domains::hosts::use_cases::read;

const TIMEOUT: Duration = Duration::from_secs(3);

/// Checks that something answers on the host's port, without starting SSH.
pub fn execute(home: &Path, revision: &str, row: usize) -> PingOutcome {
    let report = read::execute(home);
    let (host, port) = match planner::endpoint(&report, revision, row) {
        Ok(endpoint) => endpoint,
        Err(outcome) => return outcome,
    };
    let started = Instant::now();
    match transport::dial(host, port, started + TIMEOUT, |_| true) {
        Ok(_) => PingOutcome::Reachable((started.elapsed().as_millis() as u64).max(1)),
        Err(Outcome::Timeout) => PingOutcome::Timeout,
        Err(_) => PingOutcome::Unreachable,
    }
}
