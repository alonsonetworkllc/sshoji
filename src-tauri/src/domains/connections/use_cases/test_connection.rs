use std::path::Path;

use super::super::{Outcome, planner, transport};
use crate::domains::hosts::use_cases::read;

pub fn execute(home: &Path, revision: &str, row: usize, path: Option<&str>) -> Outcome {
    let report = read::execute(home);
    match planner::plan(home, &report, revision, row, path) {
        Ok(plan) => match transport::authenticated_session(home, &plan) {
            Ok(_) => Outcome::Success,
            Err(outcome) => outcome,
        },
        Err(outcome) => outcome,
    }
}
