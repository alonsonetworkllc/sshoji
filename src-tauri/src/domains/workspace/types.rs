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
}

#[derive(Serialize)]
pub struct Machine {
    pub id: String,
    pub file: String,
    pub alias: String,
    pub attached: bool,
    pub description: String,
    pub icon: String,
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
}

pub enum Action {
    Read,
    UpdateMachine {
        id: String,
        description: String,
        icon: String,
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
    },
    DeleteGroup {
        id: String,
    },
    ReassignMachine {
        id: String,
        target: String,
    },
}
