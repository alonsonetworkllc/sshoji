use serde::Serialize;

use crate::domains::workspace::types::WorkspaceError;

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ConnectError {
    NoTerminal,
    TerminalMissing,
    #[serde(untagged)]
    Workspace(WorkspaceError),
}

impl From<WorkspaceError> for ConnectError {
    fn from(error: WorkspaceError) -> Self {
        Self::Workspace(error)
    }
}
