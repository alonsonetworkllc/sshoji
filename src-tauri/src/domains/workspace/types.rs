use serde::{Deserialize, Serialize};

#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum WorkspaceError {
    Unavailable,
    Stale,
    Invalid,
    Conflict,
    Failed,
}

/// What a save did to a host's configuration file.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Change {
    Add,
    Edit,
    Rename,
    Delete,
    Restore,
}

/// A configuration file as it was before one save.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedVersion {
    pub id: i64,
    pub file: String,
    pub alias: String,
    pub change: Change,
    pub saved_at: i64,
    /// The private copy of the file. None if the save created it.
    #[serde(skip)]
    pub(crate) backup: Option<String>,
    /// Fingerprint of the file the save wrote.
    #[serde(skip)]
    pub(crate) after: Vec<u8>,
}

#[derive(Serialize)]
pub struct Workspace {
    pub machines: Vec<Machine>,
    pub groups: Vec<Group>,
    pub keys: Vec<Key>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Machine {
    pub id: String,
    pub file: String,
    pub alias: String,
    pub attached: bool,
    pub description: String,
    pub icon: String,
    pub color: String,
    pub favorite: bool,
    pub last_connected: Option<i64>,
    pub annotations: Vec<Annotation>,
    pub groups: Vec<String>,
    pub forwards: Vec<Forward>,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Forward {
    pub listen_port: u16,
    pub target_host: String,
    pub target_port: u16,
    pub label: String,
    /// Other devices can connect to the port on this computer.
    pub open_to_network: bool,
    /// Has its own action, so saving a forward leaves it as it was.
    pub favorite: bool,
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

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Terminal {
    Warp,
    Iterm,
    #[serde(rename = "terminal")]
    Apple,
    /// The one that `x-terminal-emulator` opens, chosen in the Linux system's own settings.
    System,
    GnomeTerminal,
    GnomeConsole,
    Ptyxis,
    Konsole,
    Ghostty,
    Kitty,
    Alacritty,
    Wezterm,
    Xterm,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum HostSort {
    #[default]
    Config,
    Name,
    LastConnected,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Theme {
    #[default]
    System,
    Light,
    Dark,
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Preferences {
    pub terminal: Option<Terminal>,
    pub host_sort: HostSort,
    pub sort_reversed: bool,
    pub theme: Theme,
    /// The interface language as a two-letter code. Without one the interface follows the system.
    pub language: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    #[serde(flatten)]
    pub preferences: Preferences,
    /// The terminals installed on this computer.
    pub terminals: Vec<Terminal>,
    /// Whether nothing was ever saved.
    pub first_start: bool,
}

pub enum Action {
    Read,
    SetFavorite {
        ids: Vec<String>,
        favorite: bool,
    },
    SetIcon {
        kind: String,
        ids: Vec<String>,
        icon: String,
    },
    RecordConnection {
        id: String,
        at: i64,
    },
    SaveForward {
        id: String,
        previous: Option<u16>,
        listen_port: i64,
        target_host: String,
        target_port: i64,
        label: String,
        open_to_network: bool,
    },
    DeleteForward {
        id: String,
        listen_port: u16,
    },
    SetForwardFavorite {
        listen_port: u16,
        favorite: bool,
    },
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
    RemoveGroupItems {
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
    /// Forgets what sshoji saved about a machine that no longer matches a host.
    DeleteMachine {
        id: String,
    },
}
