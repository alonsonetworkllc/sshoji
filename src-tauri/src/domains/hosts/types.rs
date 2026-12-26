use std::path::PathBuf;

use serde::{Deserialize, Serialize};

/// Source declarations, not an evaluation of what OpenSSH would use.
#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostReport {
    pub revision: String,
    pub create_reason: Option<EditReason>,
    #[serde(skip)]
    pub(crate) sources: Vec<Source>,
    #[serde(skip)]
    pub(crate) trusted_sources: bool,
    #[serde(skip)]
    pub(crate) output_used: usize,
    pub status: Status,
    pub blocks: Vec<HostBlock>,
    pub diagnostics: Vec<Diagnostic>,
}

#[derive(Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Status {
    Ready,
    #[default]
    Empty,
    Missing,
    Unreadable,
    Malformed,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostBlock {
    pub read_only: Option<EditReason>,
    pub kind: Kind,
    pub file: String,
    pub line: usize,
    pub aliases: Vec<String>,
    pub conditions: Vec<String>,
    pub settings: Vec<Setting>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub directives: Vec<DeclaredOption>,
}

#[derive(Serialize)]
pub struct DeclaredOption {
    pub name: String,
    /// Only a value that is safe to show.
    pub value: Option<String>,
    /// Every argument as written. They can hold commands or paths, so they never reach the webview.
    #[serde(skip)]
    pub(crate) arguments: Vec<String>,
    pub file: String,
    pub line: usize,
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

#[derive(Debug, Clone, Copy, Eq, PartialEq, Serialize)]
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

#[derive(Debug, PartialEq)]
pub struct Source {
    pub path: PathBuf,
    pub id: Option<(u64, u64)>,
    pub text: String,
}

impl Source {
    pub fn label(&self) -> String {
        let label = format!("~/.ssh/{}", self.path.display());
        #[cfg(windows)]
        let label = label.replace('\\', "/");
        label
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum EditReason {
    Conditional,
    Ambiguous,
    Incomplete,
    Unsafe,
    Platform,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum EditError {
    InvalidBlock,
    InvalidAlias,
    InvalidDestination,
    InvalidUser,
    InvalidPort,
    InvalidIdentity,
    Collision,
    ReadOnly,
    Stale,
    Unsafe,
    WriteFailed,
    WorkspaceUnavailable,
    NoChanges,
    Limit,
    BackupUnavailable,
    Incomplete,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct BlockSession {
    pub revision: String,
    pub row: Option<usize>,
    pub text: Option<String>,
    pub draft: Option<HostDraft>,
}

#[derive(Debug, Serialize)]
pub struct BlockView {
    pub text: String,
    pub draft: HostDraft,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct HostDraft {
    pub alias: String,
    pub destination: String,
    pub user: String,
    pub port: String,
    pub identities: Vec<String>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum DiffKind {
    Remove,
    Add,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct DiffLine {
    pub kind: DiffKind,
    pub line: usize,
    pub text: String,
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostPreview {
    pub id: String,
    pub file: String,
    pub line: usize,
    pub diff: Vec<DiffLine>,
    pub earlier: Vec<String>,
    /// The file is no longer what the save being undone wrote.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub changed: bool,
    /// The file did not exist before the save being undone.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub removes_file: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub workspace_pending: bool,
    /// Identifies the state before this save, so it can be undone.
    pub version: i64,
    pub backup: Option<String>,
    pub report: HostReport,
}
