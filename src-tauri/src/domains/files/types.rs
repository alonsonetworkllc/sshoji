use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Place {
    Local,
    Host {
        revision: String,
        row: usize,
        path: Option<String>,
    },
}

#[derive(Debug, Serialize)]
pub struct Opened {
    pub id: String,
    pub home: String,
}

#[derive(Debug, Serialize)]
pub struct Listing {
    pub path: String,
    pub entries: Vec<Entry>,
}

#[derive(Debug, Serialize)]
pub struct Entry {
    pub name: String,
    pub kind: Kind,
    /// True for folders and for links that resolve to one.
    pub folder: bool,
    pub size: u64,
    pub modified: Option<i64>,
    pub permissions: String,
    pub target: Option<String>,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Kind {
    File,
    Folder,
    Link,
    Other,
}

/// What to do with a top-level item whose name is already taken.
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Existing {
    Ask,
    Replace,
    KeepBoth,
    Skip,
}

pub struct CopyRequest {
    pub id: String,
    pub from: String,
    pub paths: Vec<String>,
    pub to: String,
    pub folder: String,
    pub existing: Existing,
}

/// An item by the folder it was listed in and its name there.
#[derive(Deserialize)]
pub struct Item {
    pub folder: String,
    pub name: String,
}

pub struct DeleteRequest {
    pub id: String,
    pub location: String,
    pub items: Vec<Item>,
    pub confirmed: bool,
}

/// Bytes for a copy, items for a deletion.
#[derive(Clone, Debug, Serialize)]
pub struct Progress {
    pub done: u64,
    pub total: u64,
    pub name: String,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum CopyResult {
    /// The copy waits for a decision about names already in use, a change to `~/.ssh` here, or both.
    Ask {
        names: Vec<String>,
        ssh: bool,
    },
    Done {
        copied: u64,
        skipped: u64,
    },
    Cancelled,
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum DeleteResult {
    /// Nothing is deleted before the user agrees. `ssh` tells of a change to `~/.ssh` here.
    Confirm { ssh: bool },
    Deleted {
        removed: u64,
        /// The requested items that are still there, all or in part.
        left: Vec<String>,
        cancelled: bool,
        /// The first reason an item was left.
        error: Option<FileError>,
    },
}

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Change {
    /// The change waits because it touches `~/.ssh` here.
    Confirm,
    Done,
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum FileError {
    /// A copy or another change uses the same place.
    Busy,
    Closed,
    Denied,
    Exists,
    /// Not usable as the name of an item.
    Name,
    /// A home folder, or a folder that holds it.
    Protected,
    Trash,
    NotFound,
    NotFolder,
    NoSpace,
    Failed,
}
