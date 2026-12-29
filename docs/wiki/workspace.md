---
type: Domain
description: Organize SSH aliases and key files locally without changing OpenSSH configuration.
tags: [workspace, hosts, keys]
---

# Workspace

## What it does

Users can group hosts and keys, give them icons and keep notes on individual SSH aliases. A **machine** is the workspace’s local record for one literal alias. In `Host work staging`, `work` and `staging` share SSH settings but can have different descriptions, notes and groups. Key icons and memberships follow the file path, so two copies of the same key can belong to different groups.

## How it works

In the inspector, double-click or right-click the icon beside the host or key name to change its icon and color. From the keyboard, focus the icon and press Enter. If a host has several aliases, choose the alias first. Switch between **Pastel**, **Bright** and **Dark** to see more colors. Select **Done** to save. Right-click a list row to change its icon or groups immediately. Key colors follow the file path and don’t change the key file.

In **Details & notes**, **Done** in the icon or group picker updates the draft. **Save details** saves the description, icon, color and groups together. Each annotation saves separately. Deleting one leaves the other note numbers unchanged.

The local SQLite database links notes to machine IDs and lets machines and key files share groups.

```mermaid
erDiagram
    %% source: docs/design/ssh-workspace.md, src-tauri/src/domains/workspace/repositories/schema.sql
    MACHINE ||--o{ ANNOTATION : receives
    MACHINE ||--o| PENDING_RENAME : awaits
    MACHINE ||--o{ MEMBERSHIP : participates_in
    SAVED_VERSION ||--o{ VERSION_LINK : remembers
    SAVED_VERSION ||--o| PENDING_RESTORE : awaits
    GROUP_NAME ||--o{ MEMBERSHIP : includes
    GROUP_NAME ||--o{ KEY_MEMBERSHIP : includes
    KEY_METADATA ||--o{ KEY_MEMBERSHIP : participates_in
```

### Shared groups

Use **+** beside Groups to create a group. Right-click a group to change its name, icon, color or scope. New groups appear in both Hosts and Keys by default. At least one scope must stay enabled. Hiding a group in one tab preserves its memberships there.

Shift-click to select a range of visible rows, then drag the selection onto a group. The translucent preview follows the pointer from its top-left corner as a stack of up to four cards, with the item count when there is more than one. Groups accept drops but cannot be reordered by dragging. Key rows can be dragged or organized from the row menu. A host row can be only when it shows one literal alias. A range drag skips shared and pattern host rows. Use **Details & notes** for each alias on a shared `Host` line. The drop adds memberships without replacing existing ones. Right-click an item to change its groups, favorite or icon. On a selected row, the menu changes the whole selection in one action. Deleting a group removes its memberships, not hosts or key files.

### Keeping notes through a rename

Even a workspace read can change SQLite. In one transaction, Rust matches machines to the current host report, applies the requested action and returns the full workspace. It discards empty detached records and keeps those with metadata for manual reassignment.

An SSH file replacement and a SQLite transaction cannot commit together. Before an in-app edit replaces one unique literal alias with one unused alias, Rust records the proposed alias and hashes of the entire file before and after the edit. The next complete report determines which alias to look for.

| Saved source file | Expected alias |
|---|---|
| Matches the proposed text | New alias |
| Matches the original text | Original alias |
| Missing or matches neither | None. Detach the machine. |

With no pending rename, Rust looks for the stored alias. In every case, the alias must be unique across the report and still in the same file. A matching destination alone never transfers notes.

### Keeping notes through an undo

Each saved version lists the machines attached just before the save. A restore records a pending restore, and the next complete report applies it once if the file holds the restored text.

- In the restored file, each listed machine returns to its alias. A machine that took the alias since is detached, not merged.
- In other files, a machine returns only if it is detached and its alias is free.
- A machine attached in another file since then stays there.
- A machine discarded because it only had a star or last connection is created again with both.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/workspace/overview/`](../../frontend/src/app/workspace/overview) | Coordinate Hosts, Keys and Files, preserve drafts across tabs and match key links to host blocks. |
| [`frontend/src/app/workspace/groups/`](../../frontend/src/app/workspace/groups) | Filter by scope, edit groups and handle selection drops and context menus. |
| [`frontend/src/app/workspace/organize/`](../../frontend/src/app/workspace/organize) | Edit machine details and individual notes, and reassign detached records. |
| [`frontend/src/app/workspace/api.ts`](../../frontend/src/app/workspace/api.ts) | Send the host revision with each desktop request. |
| [`src-tauri/src/domains/workspace/use_cases/organize.rs`](../../src-tauri/src/domains/workspace/use_cases/organize.rs) | Validate changes and return the updated snapshot. |
| [`src-tauri/src/domains/workspace/use_cases/rename.rs`](../../src-tauri/src/domains/workspace/use_cases/rename.rs) | Match aliases and recover interrupted renames. |
| [`src-tauri/src/domains/workspace/use_cases/versions.rs`](../../src-tauri/src/domains/workspace/use_cases/versions.rs) | Record saves, list earlier versions and return machines after a restore. |
| [`src-tauri/src/domains/workspace/repositories/`](../../src-tauri/src/domains/workspace/repositories) | Maintain the SQLite schema, machine identities, memberships and note numbers. |
| [`src-tauri/src/domains/workspace/tests.rs`](../../src-tauri/src/domains/workspace/tests.rs) | Cover persistence, rollback and alias recovery. |
| [`frontend/tests/organize.test.tsx`](../../frontend/tests/organize.test.tsx) | Cover separate note drafts, group selection and reassignment. |
| [`frontend/tests/workspace.test.tsx`](../../frontend/tests/workspace.test.tsx) | Cover tab changes, filtered key links and import refreshes. |
| [`frontend/tests/item-menu.test.tsx`](../../frontend/tests/item-menu.test.tsx) | Cover copy actions, key actions and icon choices in the item menu. |

## Constraints

- Wildcards and negations do not identify machines. Matching ignores ASCII case, so `work` and `WORK` cannot claim separate records.
- Diagnostics or an unreadable or malformed report stop reconciliation. An incomplete report cannot clear a pending rename or restore.
- Reassignment requires an attached target with no description, icon, color, notes or memberships. The detached machine keeps its ID and takes the target’s file and alias. The workspace never merges records.
- Only a detached machine can be deleted. Its notes, memberships and port forwards go with it, and any of those forwards that is running stops.

## Coupling

- [Hosts](hosts.md) supplies the report, source labels and file text used for rename recovery. [`frontend/src/app/hosts/list/use-organization.ts`](../../frontend/src/app/hosts/list/use-organization.ts) loads the workspace and holds the state shared by the Hosts and Keys tabs. A group filter narrows the list, but an SSH edit still affects every alias on the shared block.
- [Keys](keys.md) supplies inventory links by row in the unfiltered host report. The overview maps links only when revisions match. Importing keys refreshes the inventory without discarding a host draft.
- [Files](files.md) is a tab of the overview. It has no group filter, but its place picker lists hosts under their groups. The place picker, host identity picker and key assignment dialog share [`frontend/src/app/workspace/groups/grouped-picker.tsx`](../../frontend/src/app/workspace/groups/grouped-picker.tsx).
- [Desktop](desktop.md) exposes the revision-bound workspace commands. Keep their arguments and errors aligned with the frontend API.

See the [business rules](../business/ssh-workspace.md) and [workspace design](../design/ssh-workspace.md) for the distinction between SSH settings and local organization.
