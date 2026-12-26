use serde::Serialize;

/// Public metadata from one config revision and the current local files.
#[derive(Serialize)]
pub struct Inventory {
    pub revision: String,
    pub keys: Vec<KeyEntry>,
    pub partial: bool,
    pub folders: Vec<KeyFolder>,
}

/// A saved folder. A missing one stays listed, because its drive may be disconnected.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct KeyFolder {
    pub path: String,
    pub missing: bool,
}

#[derive(Debug, Serialize)]
pub struct KeyEntry {
    pub path: String,
    pub kind: Kind,
    pub status: Status,
    pub reason: Option<Reason>,
    pub algorithm: Option<String>,
    pub fingerprint: Option<String>,
    pub links: Vec<KeyLink>,
}

#[derive(Debug, Serialize)]
pub struct KeyLink {
    pub row: usize,
    pub alias: String,
    pub origin: Origin,
    pub declared: String,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Private,
    Public,
    Certificate,
    Unknown,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Available,
    Missing,
    Locked,
    Unreadable,
    Unsafe,
    Unresolved,
    Invalid,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Reason {
    Missing,
    Empty,
    Malformed,
    Binary,
    MalformedPem,
    IncompletePem,
    Unsupported,
    TooLarge,
    AccessDenied,
    Unreadable,
    UnsafePermissions,
    Unresolved,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Origin {
    Explicit,
    Inherited,
    Default,
    Conditional,
}
