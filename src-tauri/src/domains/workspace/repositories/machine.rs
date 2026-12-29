use std::collections::HashMap;

use rusqlite::{OptionalExtension, Transaction, params};
use uuid::Uuid;

use super::super::types::{Annotation, Forward, Group, Key, Machine, Workspace, WorkspaceError};
use super::version::Link;

/// Holds for a machine with nothing to move to another host. A star or last connection alone does not count.
const EMPTY: &str = "description = '' AND icon = '' AND color = ''
    AND NOT EXISTS (SELECT 1 FROM annotation WHERE machine_id = machine.id)
    AND NOT EXISTS (SELECT 1 FROM membership WHERE machine_id = machine.id)
    AND NOT EXISTS (SELECT 1 FROM port_forward WHERE machine_id = machine.id)";

pub struct Binding {
    pub id: String,
    pub file: String,
    pub alias: String,
    pub pending: Option<Pending>,
}

pub struct Pending {
    pub alias: String,
    pub before: Vec<u8>,
    pub after: Vec<u8>,
}

pub fn bindings(tx: &Transaction<'_>) -> Result<Vec<Binding>, WorkspaceError> {
    let mut query = tx.prepare(
        "SELECT id, file, alias, new_alias, before_hash, after_hash FROM machine
         LEFT JOIN pending_rename ON machine_id = id WHERE attached = 1",
    )?;
    let rows = query.query_map([], |row| {
        let pending = match row.get(3)? {
            Some(alias) => Some(Pending {
                alias,
                before: row.get(4)?,
                after: row.get(5)?,
            }),
            None => None,
        };
        Ok(Binding {
            id: row.get(0)?,
            file: row.get(1)?,
            alias: row.get(2)?,
            pending,
        })
    })?;
    Ok(rows.collect::<rusqlite::Result<_>>()?)
}

pub fn prepare_rename(
    file: &str,
    old: &str,
    new: &str,
    before: &[u8],
    after: &[u8],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "INSERT INTO pending_rename(machine_id, new_alias, before_hash, after_hash)
         SELECT id, ?3, ?4, ?5 FROM machine WHERE file = ?1 AND alias = ?2 AND attached = 1",
        params![file, old, new, before, after],
    )?)
}

pub fn clear_pending(id: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute("DELETE FROM pending_rename WHERE machine_id = ?", [id])?;
    Ok(())
}

pub fn attach(
    file: &str,
    alias: &str,
    id: &str,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "UPDATE machine SET file = ?, alias = ?, attached = 1 WHERE id = ?",
        [file, alias, id],
    )?)
}

pub fn create<'a>(
    entries: impl Iterator<Item = (&'a str, &'a str)>,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let mut insert = tx.prepare("INSERT INTO machine(id, file, alias) VALUES (?, ?, ?)")?;
    for (file, alias) in entries {
        insert.execute(params![Uuid::new_v4().to_string(), file, alias])?;
    }
    Ok(())
}

pub fn detach(id: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute("UPDATE machine SET attached = 0 WHERE id = ?", [id])?;
    Ok(())
}

/// Put machines back on the aliases they had when a version of `file` was current.
pub fn relink(file: &str, links: &[Link], tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    // Hosts in other files keep a machine they have. The restore did not change them.
    let mut movable = tx.prepare(
        "SELECT EXISTS (SELECT 1 FROM machine WHERE id = ?1 AND (attached = 0 OR file = ?2 AND ?2 = ?3))
         AND (?2 = ?3 OR NOT EXISTS (SELECT 1 FROM machine WHERE alias = ?4 AND attached = 1))",
    )?;
    let mut moves = Vec::new();
    for link in links {
        if movable.query_row([&link.machine, file, &link.file, &link.alias], |row| {
            row.get(0)
        })? {
            moves.push(link);
        }
    }
    // Free every alias first, because two machines may trade names.
    for link in &moves {
        tx.execute(
            "UPDATE machine SET attached = 0 WHERE attached = 1 AND (id = ?1 OR alias = ?2)",
            [&link.machine, &link.alias],
        )?;
    }
    for link in &moves {
        attach(&link.file, &link.alias, &link.machine, tx)?;
    }
    for link in links {
        tx.execute(
            "INSERT INTO machine(id, file, alias, favorite, last_connected)
             SELECT ?1, ?2, ?3, ?4, ?5 WHERE NOT EXISTS
             (SELECT 1 FROM machine WHERE id = ?1 OR (attached = 1 AND alias = ?3))",
            params![
                link.machine,
                link.file,
                link.alias,
                link.favorite,
                link.last_connected
            ],
        )?;
    }
    Ok(())
}

pub fn discard_empty(tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    tx.execute(
        &format!("DELETE FROM machine WHERE attached = 0 AND {EMPTY}"),
        [],
    )?;
    Ok(())
}

pub fn reassign(id: &str, target: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    let (file, alias, connected): (String, String, Option<i64>) = tx
        .query_row(
            &format!(
                "DELETE FROM machine WHERE id = ? AND attached = 1 AND favorite = 0 AND {EMPTY}
                 AND EXISTS (SELECT 1 FROM machine WHERE id = ? AND attached = 0)
                 RETURNING file, alias, last_connected"
            ),
            [target, id],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
        .optional()?
        .ok_or(WorkspaceError::Conflict)?;
    attach(&file, &alias, id, tx)?;
    tx.execute(
        "UPDATE machine SET last_connected = ?1
         WHERE id = ?2 AND (last_connected IS NULL OR last_connected < ?1)",
        params![connected, id],
    )?;
    Ok(())
}

pub fn delete_detached(id: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    for table in ["pending_rename", "annotation", "membership", "port_forward"] {
        tx.execute(&format!("DELETE FROM {table} WHERE machine_id = ?"), [id])?;
    }
    changed(tx.execute("DELETE FROM machine WHERE id = ? AND attached = 0", [id])?)
}

fn changed(count: usize) -> Result<(), WorkspaceError> {
    if count == 1 {
        Ok(())
    } else {
        Err(WorkspaceError::Stale)
    }
}

pub fn update(
    id: &str,
    description: &str,
    icon: &str,
    color: Option<&str>,
    groups: &[String],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "UPDATE machine SET description = ?, icon = ?, color = COALESCE(?, color) WHERE id = ? AND attached = 1",
        params![description, icon, color, id],
    )?)?;
    tx.execute(
        "DELETE FROM membership WHERE machine_id = ? AND group_id IN (SELECT id FROM group_name WHERE hosts = 1)",
        [id],
    )?;
    let mut insert =
        tx.prepare("INSERT OR IGNORE INTO membership(machine_id, group_id) VALUES (?, ?)")?;
    for group in groups {
        insert.execute([id, group])?;
    }
    Ok(())
}

pub fn set_favorite(
    ids: &[String],
    favorite: bool,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let mut update = tx.prepare("UPDATE machine SET favorite = ? WHERE id = ? AND attached = 1")?;
    for id in ids {
        changed(update.execute(params![favorite, id])?)?;
    }
    Ok(())
}

pub fn set_icon(
    kind: &str,
    ids: &[String],
    icon: &str,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let mut update = tx.prepare(match kind {
        "host" => "UPDATE machine SET icon = ?1 WHERE id = ?2 AND attached = 1",
        "key" => {
            "INSERT INTO key_metadata(path, icon) VALUES (?2, ?1)
             ON CONFLICT(path) DO UPDATE SET icon = excluded.icon"
        }
        _ => return Err(WorkspaceError::Invalid),
    })?;
    for id in ids {
        if kind == "key" {
            check_key(id)?;
        }
        changed(update.execute([icon, id])?)?;
    }
    Ok(())
}

pub fn check_key(path: &str) -> Result<(), WorkspaceError> {
    if path.trim().is_empty() || path.contains('\0') || path.chars().count() > 4096 {
        return Err(WorkspaceError::Invalid);
    }
    Ok(())
}

pub fn record_connection(id: &str, at: i64, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "UPDATE machine SET last_connected = ? WHERE id = ? AND attached = 1",
        params![at, id],
    )?)
}

pub fn save_forward(
    id: &str,
    previous: Option<u16>,
    forward: &Forward,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let Forward {
        listen_port,
        target_host,
        target_port,
        label,
        open_to_network,
        favorite: _,
    } = forward;
    let count = match previous {
        Some(previous) => tx.execute(
            "UPDATE port_forward SET listen_port = ?, target_host = ?, target_port = ?, label = ?,
             open_to_network = ? WHERE listen_port = ? AND machine_id = ?
             AND EXISTS (SELECT 1 FROM machine WHERE id = machine_id AND attached = 1)",
            params![
                listen_port,
                target_host,
                target_port,
                label,
                open_to_network,
                previous,
                id
            ],
        ),
        None => tx.execute(
            "INSERT INTO port_forward(listen_port, machine_id, target_host, target_port, label,
             open_to_network)
             SELECT ?1, id, ?2, ?3, ?4, ?5 FROM machine WHERE id = ?6 AND attached = 1",
            params![
                listen_port,
                target_host,
                target_port,
                label,
                open_to_network,
                id
            ],
        ),
    }?;
    changed(count)
}

pub fn set_forward_favorite(
    listen_port: u16,
    favorite: bool,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "UPDATE port_forward SET favorite = ? WHERE listen_port = ?
         AND EXISTS (SELECT 1 FROM machine WHERE id = machine_id AND attached = 1)",
        params![favorite, listen_port],
    )?)
}

pub fn delete_forward(
    id: &str,
    listen_port: u16,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "DELETE FROM port_forward WHERE machine_id = ? AND listen_port = ?",
        params![id, listen_port],
    )?)
}

pub fn add_group_items(
    group: &str,
    kind: &str,
    ids: &[String],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let enabled: bool = match kind {
        "host" => tx
            .query_row(
                "SELECT hosts FROM group_name WHERE id = ?",
                [group],
                |row| row.get(0),
            )
            .optional()?,
        "key" => tx
            .query_row("SELECT keys FROM group_name WHERE id = ?", [group], |row| {
                row.get(0)
            })
            .optional()?,
        _ => return Err(WorkspaceError::Invalid),
    }
    .ok_or(WorkspaceError::Stale)?;
    if !enabled || ids.is_empty() {
        return Err(WorkspaceError::Invalid);
    }

    for id in ids {
        if kind == "host" {
            let exists: bool = tx.query_row(
                "SELECT EXISTS(SELECT 1 FROM machine WHERE id = ? AND attached = 1)",
                [id],
                |row| row.get(0),
            )?;
            if !exists {
                return Err(WorkspaceError::Stale);
            }
            tx.execute(
                "INSERT OR IGNORE INTO membership(machine_id, group_id) VALUES (?, ?)",
                [id, group],
            )?;
        } else {
            check_key(id)?;
            tx.execute("INSERT OR IGNORE INTO key_metadata(path) VALUES (?)", [id])?;
            tx.execute(
                "INSERT OR IGNORE INTO key_membership(path, group_id) VALUES (?, ?)",
                [id, group],
            )?;
        }
    }
    Ok(())
}

pub fn remove_group_items(
    group: &str,
    kind: &str,
    ids: &[String],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let mut delete = tx.prepare(match kind {
        "host" => "DELETE FROM membership WHERE machine_id = ? AND group_id = ?",
        "key" => "DELETE FROM key_membership WHERE path = ? AND group_id = ?",
        _ => return Err(WorkspaceError::Invalid),
    })?;
    for id in ids {
        delete.execute([id, group])?;
    }
    Ok(())
}

pub fn save_annotation(
    id: &str,
    number: Option<i64>,
    text: &str,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    if let Some(number) = number {
        return changed(tx.execute(
            "UPDATE annotation SET text = ? WHERE machine_id = ? AND number = ?
             AND EXISTS (SELECT 1 FROM machine WHERE id = machine_id AND attached = 1)",
            params![text, id, number],
        )?);
    }
    changed(tx.execute(
        "INSERT INTO annotation(machine_id, number, text)
         SELECT id, next_number, ? FROM machine WHERE id = ? AND attached = 1",
        [text, id],
    )?)?;
    tx.execute(
        "UPDATE machine SET next_number = next_number + 1 WHERE id = ?",
        [id],
    )?;
    Ok(())
}

pub fn delete_annotation(
    id: &str,
    number: i64,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    changed(tx.execute(
        "DELETE FROM annotation WHERE machine_id = ? AND number = ?
         AND EXISTS (SELECT 1 FROM machine WHERE id = machine_id AND attached = 1)",
        params![id, number],
    )?)
}

pub fn save_group(
    id: Option<&str>,
    name: &str,
    color: Option<&str>,
    icon: Option<&str>,
    hosts: Option<bool>,
    keys: Option<bool>,
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    let (current_hosts, current_keys) = if let Some(id) = id {
        tx.query_row(
            "SELECT hosts, keys FROM group_name WHERE id = ?",
            [id],
            |row| Ok((row.get::<_, bool>(0)?, row.get::<_, bool>(1)?)),
        )
        .optional()?
        .ok_or(WorkspaceError::Stale)?
    } else {
        (true, true)
    };
    let hosts = hosts.unwrap_or(current_hosts);
    let keys = keys.unwrap_or(current_keys);
    if !hosts && !keys {
        return Err(WorkspaceError::Invalid);
    }
    if let Some(id) = id {
        return changed(tx.execute(
            "UPDATE group_name SET name = ?1, color = COALESCE(?2, color), icon = COALESCE(?3, icon), hosts = ?4, keys = ?5 WHERE id = ?6",
            params![name, color, icon, hosts, keys, id],
        )?);
    }
    tx.execute(
        "INSERT INTO group_name(id, name, color, icon, hosts, keys) VALUES (?, ?, ?, ?, ?, ?)",
        params![
            Uuid::new_v4().to_string(),
            name,
            color.unwrap_or(""),
            icon.unwrap_or(""),
            hosts,
            keys
        ],
    )?;
    Ok(())
}

pub fn update_key(
    path: &str,
    icon: &str,
    color: Option<&str>,
    groups: &[String],
    tx: &Transaction<'_>,
) -> Result<(), WorkspaceError> {
    tx.execute(
        "INSERT INTO key_metadata(path, icon, color) VALUES (?1, ?2, COALESCE(?3, ''))
         ON CONFLICT(path) DO UPDATE SET icon = excluded.icon, color = COALESCE(?3, color)",
        params![path, icon, color],
    )?;
    tx.execute(
        "DELETE FROM key_membership WHERE path = ? AND group_id IN (SELECT id FROM group_name WHERE keys = 1)",
        [path],
    )?;
    let mut insert =
        tx.prepare("INSERT OR IGNORE INTO key_membership(path, group_id) VALUES (?, ?)")?;
    for group in groups {
        insert.execute([path, group])?;
    }
    Ok(())
}

pub fn delete_group(id: &str, tx: &Transaction<'_>) -> Result<(), WorkspaceError> {
    changed(tx.execute("DELETE FROM group_name WHERE id = ?", [id])?)
}

pub fn snapshot(tx: &Transaction<'_>) -> Result<Workspace, WorkspaceError> {
    let mut query = tx.prepare(
        "SELECT id, file, alias, attached, description, icon, color, favorite, last_connected
         FROM machine ORDER BY alias, id",
    )?;
    let mut machines: Vec<_> = query
        .query_map([], |row| {
            Ok(Machine {
                id: row.get(0)?,
                file: row.get(1)?,
                alias: row.get(2)?,
                attached: row.get(3)?,
                description: row.get(4)?,
                icon: row.get(5)?,
                color: row.get(6)?,
                favorite: row.get(7)?,
                last_connected: row.get(8)?,
                annotations: Vec::new(),
                groups: Vec::new(),
                forwards: Vec::new(),
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut index: HashMap<_, _> = machines
        .iter_mut()
        .map(|m| {
            (
                m.id.as_str(),
                (&mut m.annotations, &mut m.groups, &mut m.forwards),
            )
        })
        .collect();
    let mut notes =
        tx.prepare("SELECT machine_id, number, text FROM annotation ORDER BY machine_id, number")?;
    let mut rows = notes.query([])?;
    while let Some(row) = rows.next()? {
        let id = row
            .get_ref(0)?
            .as_str()
            .map_err(|_| WorkspaceError::Failed)?;
        let (annotations, ..) = index.get_mut(id).ok_or(WorkspaceError::Failed)?;
        annotations.push(Annotation {
            number: row.get(1)?,
            text: row.get(2)?,
        });
    }
    let mut memberships =
        tx.prepare("SELECT machine_id, group_id FROM membership ORDER BY machine_id, group_id")?;
    let mut rows = memberships.query([])?;
    while let Some(row) = rows.next()? {
        let id = row
            .get_ref(0)?
            .as_str()
            .map_err(|_| WorkspaceError::Failed)?;
        let (_, groups, _) = index.get_mut(id).ok_or(WorkspaceError::Failed)?;
        groups.push(row.get(1)?);
    }
    let mut saved = tx.prepare(
        "SELECT machine_id, listen_port, target_host, target_port, label, open_to_network, favorite
         FROM port_forward ORDER BY listen_port",
    )?;
    let mut rows = saved.query([])?;
    while let Some(row) = rows.next()? {
        let id = row
            .get_ref(0)?
            .as_str()
            .map_err(|_| WorkspaceError::Failed)?;
        let (.., forwards) = index.get_mut(id).ok_or(WorkspaceError::Failed)?;
        forwards.push(Forward {
            listen_port: row.get(1)?,
            target_host: row.get(2)?,
            target_port: row.get(3)?,
            label: row.get(4)?,
            open_to_network: row.get(5)?,
            favorite: row.get(6)?,
        });
    }
    let mut query =
        tx.prepare("SELECT id, name, color, icon, hosts, keys FROM group_name ORDER BY name")?;
    let groups = query
        .query_map([], |row| {
            Ok(Group {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
                icon: row.get(3)?,
                hosts: row.get(4)?,
                keys: row.get(5)?,
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut query = tx.prepare("SELECT path, icon, color FROM key_metadata ORDER BY path")?;
    let mut keys: Vec<Key> = query
        .query_map([], |row| {
            Ok(Key {
                path: row.get(0)?,
                icon: row.get(1)?,
                color: row.get(2)?,
                groups: Vec::new(),
            })
        })?
        .collect::<rusqlite::Result<_>>()?;
    let mut index: HashMap<_, _> = keys
        .iter_mut()
        .map(|key| (key.path.as_str(), &mut key.groups))
        .collect();
    let mut query =
        tx.prepare("SELECT path, group_id FROM key_membership ORDER BY path, group_id")?;
    let mut rows = query.query([])?;
    while let Some(row) = rows.next()? {
        let path = row
            .get_ref(0)?
            .as_str()
            .map_err(|_| WorkspaceError::Failed)?;
        index
            .get_mut(path)
            .ok_or(WorkspaceError::Failed)?
            .push(row.get(1)?);
    }
    Ok(Workspace {
        machines,
        groups,
        keys,
    })
}
