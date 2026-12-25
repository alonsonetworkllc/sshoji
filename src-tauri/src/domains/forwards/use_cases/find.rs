use std::path::Path;

use crate::domains::{
    hosts::types::HostReport,
    workspace::{
        types::{Action, Forward, WorkspaceError},
        use_cases::organize,
    },
};

/// The saved forward for a port, with the alias of its host. A host that left the SSH config is stale.
pub fn execute(
    data: &Path,
    report: &HostReport,
    port: u16,
) -> Result<(String, Forward), WorkspaceError> {
    organize::execute(data, report, Action::Read)?
        .machines
        .into_iter()
        .filter(|machine| machine.attached)
        .find_map(|machine| {
            let forward = machine
                .forwards
                .into_iter()
                .find(|saved| saved.listen_port == port)?;
            Some((machine.alias, forward))
        })
        .ok_or(WorkspaceError::Stale)
}
