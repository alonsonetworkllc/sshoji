---
type: Domain
description: Inspect OpenSSH declarations and review changes to a Host block before replacing its source file.
tags: [ssh, hosts, configuration]
---

# Hosts


## What it does

Hosts shows where SSH settings come from and lets users edit the declaration that owns them. A row shows declared settings, not the final settings OpenSSH would use. For example, `Host work staging` gives `work` and `staging` separate notes and groups, but changing `User` affects both. **All Hosts** represents `Host *`, a rule rather than a machine.

## How it works

**Save** opens a review over the draft. Only **Save changes** authorizes Rust to write the reviewed contents.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md
    %% source: frontend/src/app/hosts/edit/machine.ts
    %% source: src-tauri/src/domains/hosts/use_cases/preview.rs
    %% source: src-tauri/src/domains/hosts/use_cases/save.rs
    %% source: src-tauri/src/domains/hosts/repositories/config/write/unix.rs
    accTitle: Review a new or edited Host block
    accDescr: The editor keeps rejected drafts. Rust checks the source revision again before it creates or replaces the file.
    Draft["Inspector draft"] -->|Save| Preview{"preview_host_block"}
    Preview -->|Stale or read-only| Conflict["Keep draft for reload"]
    Preview -->|Other rejection| Draft
    Preview -->|Valid| Review["Review file diff"]
    Review -->|Back to edit| Draft
    Review -->|Save changes| Save{"save_host(id)"}
    Save -->|Stale or read-only| Conflict
    Save -->|Other rejection| Draft
    Conflict -->|Target still identifiable| Draft
    Save -->|Checks pass| Write{"write::replace"}
    Write -->|Stale or read-only| Conflict
    Write -->|Other failure| Draft
    Write -->|Saved| Result["Return fresh HostReport and backup path if any"]
```

`read_hosts` expands permitted `Include` entries in place, starting at `~/.ssh/config`. The report records source files, lines and conditions without running commands. Sorting or filtering the list never changes the edit target: the editor uses the original report row and revision. **New host** has no row and appends to the main config.

**All directives** and **Block text** share a draft for the selected block. **Not set** omits a directive. **No** writes an explicit `no`. The editor preserves repeated settings such as `IdentityFile` in order. **Apply changes** updates the inspector, not the file. Review flags earlier declarations that might overlap without predicting which value wins.

Rust retains the proposed contents behind a preview ID. Starting another preview invalidates the previous ID. After a conflict, reload can follow a moved block only if its alias list identifies a unique writable match in the original file. Otherwise, reopen the declaration from the list.

The draft survives the reload. If additional settings were edited after the full block loaded, or directives were applied, the draft keeps its whole block text. Saving it replaces outside changes to that block, which the review diff shows. Edits made before the full block loaded are matched to the fresh block by name, then by value or position. The inspector lists any it could not keep.

sshoji rereads the configuration every 5 seconds, whichever tab is showing, and updates the list only if the report revision or read status changed. The revision covers the included files, their contents and identity, and whether each is safe to edit. Reading pauses during a reload, while a new host or unsaved host changes are open, while any dialog is open, while local details or notes are being edited, managed or saved, and while a key is being chosen or assigned.

**Delete host** and the Delete key use `preview_delete_hosts` for writable blocks with a single literal alias. One review covers the selected hosts of one file, and the next file opens after it is saved. It requires the same approval as an edit. A stale deletion closes with a refresh rather than applying to changed files. Removing a group membership never deletes a declaration.

### Undoing a save

`write::replace` records each save through `versions::record` after the backup exists and before the file changes. The record holds the backup path, a hash of the new text and the machine attached to each alias. **Undo** in the save confirmation (Cmd+Z or Ctrl+Z outside text fields) and **Earlier versions** both send a version ID to `preview_restore`. It compares the whole file with its backup and returns an ordinary preview for `save_host`. A diff that differs only in line endings shows them as `␍` and `␊`.

- `changed` means the file no longer holds what that save wrote.
- `removesFile` means the save created the file, so restoring deletes it after backing it up.
- `backupUnavailable` means the backup is missing, unsafe or not a configuration. `incomplete` means the restored text would leave the config with diagnostics.
- If replacement fails, the record is removed.

[Workspace](workspace.md) returns local details to the restored aliases.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/hosts/list/`](../../frontend/src/app/hosts/list) | Show declarations, match aliases to local details and retain the original row. |
| [`frontend/src/app/hosts/list/use-config-polling.ts`](../../frontend/src/app/hosts/list/use-config-polling.ts) | Pick up changes made outside the app and decide when to pause. |
| [`frontend/src/app/hosts/edit/machine.ts`](../../frontend/src/app/hosts/edit/machine.ts) | Manage the draft, review, approval and conflict recovery. |
| [`frontend/src/app/hosts/versions/`](../../frontend/src/app/hosts/versions) | List earlier versions and open one for review. |
| [`frontend/src/app/hosts/directives/`](../../frontend/src/app/hosts/directives) | Keep directive controls and block text in sync. |
| [`frontend/src/app/hosts/api.ts`](../../frontend/src/app/hosts/api.ts) | Invoke desktop commands and locate a stale target in a fresh report. |
| [`src-tauri/src/domains/hosts/use_cases/read.rs`](../../src-tauri/src/domains/hosts/use_cases/read.rs) | Expand includes, record diagnostics and determine edit restrictions and revision. |
| [`src-tauri/src/domains/hosts/use_cases/preview.rs`](../../src-tauri/src/domains/hosts/use_cases/preview.rs) | Resolve the target and retain proposed file contents for approval. `draft` builds the same contents in memory for a connection test. |
| [`src-tauri/src/domains/hosts/use_cases/block.rs`](../../src-tauri/src/domains/hosts/use_cases/block.rs), [`src-tauri/src/domains/hosts/use_cases/patch.rs`](../../src-tauri/src/domains/hosts/use_cases/patch.rs) | Validate edits, check alias collisions and build the replacement text and diff. |
| [`src-tauri/src/domains/hosts/use_cases/save.rs`](../../src-tauri/src/domains/hosts/use_cases/save.rs) | Recheck sources and coordinate replacement with alias changes. |
| [`src-tauri/src/domains/hosts/version_tests.rs`](../../src-tauri/src/domains/hosts/version_tests.rs) | Cover undo after each kind of save, outside changes, unsafe backups and interrupted restores. |
| [`src-tauri/src/domains/hosts/repositories/config/`](../../src-tauri/src/domains/hosts/repositories/config) | Check file safety, back up originals and install staged files. |

## Constraints

- An incomplete read leaves readable rows visible but blocks writes. A missing main config can become a private file on first approval. An inaccessible or malformed config is not empty.
- Global and conditional sections, blocks containing `Include` and files included repeatedly are read-only. Block text cannot introduce another `Host`, `Match` or `Include`.
- A change to any included file can invalidate approval. On macOS and Linux, the writer checks the target's identity, permissions and contents and backs up an existing file before atomic replacement. Copies are numbered in a folder named after the host, such as `~/.sshoji/backups/work/3.conf`. Each copy holds the whole file as it was before the save. Copies are never deleted. Only the last 100 saves are listed, and copies made before sshoji recorded versions are not.
- On other platforms, including Windows, hosts can be viewed but not created, edited or deleted.

## Coupling

- [Desktop](desktop.md) exposes the host commands. `save_host` accepts the preview ID, not a path or replacement text.
- [Connections](connections.md) receives the report revision and original row from the inspector for a single literal alias, not a shared header or pattern. For unsaved edits, it receives the edit session and reads the result through `preview::draft`.
- [Files](files.md) sends the report revision and original row to open a host. It offers the same single literal aliases.
- [Keys](keys.md) supplies the inventory for opening or replacing an identity in the inspector. Removing an assignment does not delete the key. Keys reuses the host editor, review and save result to assign or remove a key, and links keys to hosts by report revision and row.
- [Workspace](workspace.md) owns local details per alias. Hosts remain visible without workspace storage, but saving requires workspace access. `workspacePending` means the file was saved but a rename or restore still needs reconciliation.
