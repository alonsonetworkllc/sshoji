use std::{path::Path, sync::Arc};

use super::find;
use crate::domains::{
    forwards::running::Forwards, hosts::types::HostReport, workspace::types::WorkspaceError,
};

pub fn execute(
    data: &Path,
    report: &HostReport,
    forwards: &Arc<Forwards>,
    port: u16,
) -> Result<(), WorkspaceError> {
    let (alias, forward) = find::execute(data, report, port)?;
    forwards.start(&alias, &forward);
    Ok(())
}
