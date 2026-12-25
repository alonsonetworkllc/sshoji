use serde::Serialize;

/// A port without a status is off.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ForwardStatus {
    pub listen_port: u16,
    pub state: ForwardState,
    pub reason: Option<ForwardFailure>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ForwardState {
    Starting,
    Running,
    Failed,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ForwardFailure {
    PortInUse,
    Authentication,
    HostKey,
    Unreachable,
    Stopped,
    Failed,
}
