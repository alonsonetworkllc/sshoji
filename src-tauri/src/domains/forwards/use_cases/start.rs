use std::{path::Path, sync::Arc};

use crate::domains::{
    forwards::running::Forwards,
    hosts::types::HostReport,
    workspace::{
        types::{Action, WorkspaceError},
        use_cases::organize,
    },
};

pub fn execute(
    data: &Path,
    report: &HostReport,
    forwards: &Arc<Forwards>,
    port: u16,
) -> Result<(), WorkspaceError> {
    let view = organize::execute(data, report, Action::Read)?;
    let (machine, forward) = view
        .machines
        .iter()
        .filter(|machine| machine.attached)
        .flat_map(|machine| machine.forwards.iter().map(move |saved| (machine, saved)))
        .find(|(_, saved)| saved.listen_port == port)
        .ok_or(WorkspaceError::Stale)?;
    forwards.start(&machine.alias, forward);
    Ok(())
}
