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

/// What one test found. The target is the forward's host and port, as the server sees them.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ForwardTest {
    Success,
    /// The target refused the connection.
    Refused,
    /// The server could not look the name up.
    UnknownName,
    /// The target did not answer the server.
    NoAnswer,
    /// The server does not let this user reach the target.
    Forbidden,
    Authentication,
    HostKey,
    Unreachable,
    Stale,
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
