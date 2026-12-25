use std::path::Path;

use crate::domains::{
    forwards::running::Forwards,
    hosts::types::HostReport,
    workspace::{
        types::{Action, Workspace, WorkspaceError},
        use_cases::organize,
    },
};

/// Changes or deletes the forward saved at `port` and turns it off. A rejected change leaves it on.
pub fn execute(
    data: &Path,
    report: &HostReport,
    forwards: &Forwards,
    port: Option<u16>,
    action: Action,
) -> Result<Workspace, WorkspaceError> {
    let view = organize::execute(data, report, action)?;
    if let Some(port) = port {
        forwards.stop(port);
    }
    Ok(view)
}
