use std::path::Path;

use crate::domains::{
    forwards::running::Forwards,
    hosts::types::HostReport,
    workspace::{
        types::{Action, Workspace, WorkspaceError},
        use_cases::organize,
    },
};

/// Applies `action`, then turns off forwards whose host is gone, since nothing else could stop them.
pub fn execute(
    data: &Path,
    report: &HostReport,
    forwards: &Forwards,
    action: Action,
) -> Result<Workspace, WorkspaceError> {
    let view = organize::execute(data, report, action)?;
    let saved = view
        .machines
        .iter()
        .filter(|machine| machine.attached)
        .flat_map(|machine| &machine.forwards)
        .map(|forward| forward.listen_port)
        .collect();
    forwards.stop_except(&saved);
    Ok(view)
}
