CREATE TABLE IF NOT EXISTS machine (
    id TEXT PRIMARY KEY NOT NULL,
    file TEXT NOT NULL,
    alias TEXT NOT NULL COLLATE NOCASE,
    attached INTEGER NOT NULL DEFAULT 1 CHECK (attached IN (0, 1)),
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT '',
    favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1)),
    last_connected INTEGER,
    next_number INTEGER NOT NULL DEFAULT 1
);
CREATE UNIQUE INDEX IF NOT EXISTS attached_alias ON machine(alias) WHERE attached = 1;

CREATE TABLE IF NOT EXISTS pending_rename (
    machine_id TEXT PRIMARY KEY NOT NULL REFERENCES machine(id),
    new_alias TEXT NOT NULL,
    before_hash BLOB NOT NULL,
    after_hash BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS annotation (
    machine_id TEXT NOT NULL REFERENCES machine(id),
    number INTEGER NOT NULL CHECK (number > 0),
    text TEXT NOT NULL,
    PRIMARY KEY (machine_id, number)
);

CREATE TABLE IF NOT EXISTS group_name (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE
);

CREATE TABLE IF NOT EXISTS membership (
    machine_id TEXT NOT NULL REFERENCES machine(id),
    group_id TEXT NOT NULL REFERENCES group_name(id) ON DELETE CASCADE,
    PRIMARY KEY (machine_id, group_id)
);
CREATE INDEX IF NOT EXISTS group_members ON membership(group_id);

CREATE TABLE IF NOT EXISTS key_metadata (
    path TEXT PRIMARY KEY NOT NULL,
    icon TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS key_membership (
    path TEXT NOT NULL REFERENCES key_metadata(path) ON DELETE CASCADE,
    group_id TEXT NOT NULL REFERENCES group_name(id) ON DELETE CASCADE,
    PRIMARY KEY (path, group_id)
);
CREATE INDEX IF NOT EXISTS key_group_members ON key_membership(group_id);

CREATE TABLE IF NOT EXISTS port_forward (
    listen_port INTEGER PRIMARY KEY NOT NULL CHECK (listen_port BETWEEN 1024 AND 65535),
    machine_id TEXT NOT NULL REFERENCES machine(id),
    target_host TEXT NOT NULL DEFAULT 'localhost',
    target_port INTEGER NOT NULL CHECK (target_port BETWEEN 1 AND 65535),
    label TEXT NOT NULL DEFAULT '',
    open_to_network INTEGER NOT NULL DEFAULT 0 CHECK (open_to_network IN (0, 1)),
    favorite INTEGER NOT NULL DEFAULT 0 CHECK (favorite IN (0, 1))
);
CREATE INDEX IF NOT EXISTS machine_forwards ON port_forward(machine_id);

CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
    terminal TEXT CHECK (terminal IN (
        'warp', 'iterm', 'terminal', 'system', 'gnomeTerminal', 'gnomeConsole', 'konsole', 'ghostty', 'kitty',
        'alacritty', 'wezterm', 'xterm', 'ptyxis'
    )),
    host_sort TEXT NOT NULL DEFAULT 'config' CHECK (host_sort IN ('config', 'name', 'lastConnected')),
    sort_reversed INTEGER NOT NULL DEFAULT 0 CHECK (sort_reversed IN (0, 1)),
    theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'light', 'dark')),
    language TEXT CHECK (language GLOB '[a-z][a-z]')
);

CREATE TABLE IF NOT EXISTS key_folder (
    path TEXT PRIMARY KEY NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_version (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file TEXT NOT NULL,
    alias TEXT NOT NULL,
    change TEXT NOT NULL CHECK (change IN ('add', 'edit', 'rename', 'delete', 'restore')),
    saved_at INTEGER NOT NULL,
    backup TEXT UNIQUE,
    after_hash BLOB NOT NULL
);

-- The machine may be gone. Its star and last connection then come back from here.
CREATE TABLE IF NOT EXISTS version_link (
    version_id INTEGER NOT NULL REFERENCES saved_version(id) ON DELETE CASCADE,
    machine_id TEXT NOT NULL,
    file TEXT NOT NULL,
    alias TEXT NOT NULL,
    favorite INTEGER NOT NULL,
    last_connected INTEGER,
    PRIMARY KEY (version_id, machine_id)
);

CREATE TABLE IF NOT EXISTS pending_restore (
    id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
    version_id INTEGER NOT NULL REFERENCES saved_version(id) ON DELETE CASCADE,
    after_hash BLOB NOT NULL
);
