use serde::Serialize;

/// Source declarations, not an evaluation of what OpenSSH would use.
#[derive(Serialize)]
pub struct HostReport {
    pub status: Status,
    pub blocks: Vec<HostBlock>,
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Ready,
    Empty,
    Missing,
    Unreadable,
    Malformed,
}

#[derive(Serialize)]
pub struct HostBlock {
    pub kind: Kind,
    pub file: String,
    pub line: usize,
    pub aliases: Vec<String>,
    pub conditions: Vec<String>,
    pub settings: Vec<Setting>,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    Global,
    Host,
    Match,
}

#[derive(Serialize)]
pub struct Setting {
    pub name: Name,
    pub value: String,
    pub file: String,
    pub line: usize,
}

#[derive(Serialize)]
pub enum Name {
    HostName,
    User,
    Port,
    IdentityFile,
}

#[derive(Serialize)]
pub struct Diagnostic {
    pub code: Code,
    pub file: String,
    pub line: usize,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Code {
    Outside,
    Unreadable,
    Cycle,
    Limit,
    Malformed,
    Unsupported,
}
