use serde::Serialize;

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum WorkspaceError {
    Unavailable,
    Stale,
    Invalid,
    Conflict,
    Failed,
}

#[derive(Serialize)]
pub struct Workspace {
    pub machines: Vec<Machine>,
    pub groups: Vec<Group>,
    pub keys: Vec<Key>,
}

#[derive(Serialize)]
pub struct Machine {
    pub id: String,
    pub file: String,
    pub alias: String,
    pub attached: bool,
    pub description: String,
    pub icon: String,
    pub color: String,
    pub annotations: Vec<Annotation>,
    pub groups: Vec<String>,
}

#[derive(Serialize)]
pub struct Annotation {
    pub number: i64,
    pub text: String,
}

#[derive(Serialize)]
pub struct Group {
    pub id: String,
    pub name: String,
    pub color: String,
    pub icon: String,
    pub hosts: bool,
    pub keys: bool,
}

#[derive(Serialize)]
pub struct Key {
    pub path: String,
    pub icon: String,
    pub color: String,
    pub groups: Vec<String>,
}

pub enum Action {
    Read,
    UpdateMachine {
        id: String,
        description: String,
        icon: String,
        color: Option<String>,
        groups: Vec<String>,
    },
    SaveAnnotation {
        id: String,
        number: Option<i64>,
        text: String,
    },
    DeleteAnnotation {
        id: String,
        number: i64,
    },
    SaveGroup {
        id: Option<String>,
        name: String,
        color: Option<String>,
        icon: Option<String>,
        hosts: Option<bool>,
        keys: Option<bool>,
    },
    UpdateKey {
        path: String,
        icon: String,
        color: Option<String>,
        groups: Vec<String>,
    },
    AddGroupItems {
        group: String,
        kind: String,
        ids: Vec<String>,
    },
    DeleteGroup {
        id: String,
    },
    ReassignMachine {
        id: String,
        target: String,
    },
}
