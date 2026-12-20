CREATE TABLE IF NOT EXISTS machine (
    id TEXT PRIMARY KEY NOT NULL,
    file TEXT NOT NULL,
    alias TEXT NOT NULL COLLATE NOCASE,
    attached INTEGER NOT NULL DEFAULT 1 CHECK (attached IN (0, 1)),
    description TEXT NOT NULL DEFAULT '',
    icon TEXT NOT NULL DEFAULT '',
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
