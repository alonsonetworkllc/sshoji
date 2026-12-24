---
type: Domain
description: Organize SSH aliases and key files locally without changing OpenSSH configuration.
tags: [workspace, hosts, keys]
---

# Workspace

## What it does

Users can group hosts and keys, give them icons and keep notes on individual SSH aliases. A **machine** is the workspace’s local record for one literal alias. In `Host work staging`, `work` and `staging` share SSH settings but can have different descriptions, notes and groups. Key icons and memberships follow the file path, so two copies of the same key can belong to different groups.

## How it works

Double-click or right-click the icon beside a host or key name to change its icon and color. From the keyboard, focus the icon and press Enter. Switch between **Pastel**, **Bright** and **Dark** to see more colors. Select **Done** to save. Key colors follow the file path and don’t change the key file.

In **Details & notes**, save a machine’s description, icon, color and groups together. Each annotation saves separately. Deleting one leaves the other note numbers unchanged.

The local SQLite database links notes to machine IDs and lets machines and key files share groups.

```mermaid
erDiagram
    %% source: docs/design/ssh-workspace.md, src-tauri/src/domains/workspace/repositories/schema.sql
    MACHINE ||--o{ ANNOTATION : receives
    MACHINE ||--o| PENDING_RENAME : awaits
    MACHINE ||--o{ MEMBERSHIP : participates_in
    GROUP_NAME ||--o{ MEMBERSHIP : includes
    GROUP_NAME ||--o{ KEY_MEMBERSHIP : includes
    KEY_METADATA ||--o{ KEY_MEMBERSHIP : participates_in
```

### Shared groups

Use **+** beside Groups to create a group. Right-click a group to change its name, icon, color or scope. New groups appear in both Hosts and Keys by default. At least one scope must stay enabled. Hiding a group in one tab preserves its memberships there.

Shift-click to select a range of visible rows, then drag the selection onto a group. The translucent preview follows the pointer from its top-left corner as a stack of up to four cards, with the item count when there is more than one. The drop adds memberships without replacing existing ones. Right-click an item to remove it from the active group. Deleting a group removes its memberships, not hosts or key files.

### Keeping notes through a rename

Even a workspace read can change SQLite. In one transaction, Rust matches machines to the current host report, applies the requested action and returns the full workspace. It discards empty detached records and keeps those with metadata for manual reassignment.

An SSH file replacement and a SQLite transaction cannot commit together. Before an in-app edit replaces one unique literal alias with one unused alias, Rust records the proposed alias and hashes of the entire file before and after the edit. The next complete report determines which alias to look for.

| Saved source file | Expected alias |
|---|---|
| Matches the proposed text | New alias |
| Matches the original text | Original alias |
| Missing or matches neither | None. Detach the machine. |

With no pending rename, Rust looks for the stored alias. In every case, the alias must be unique across the report and still in the same file. A matching destination alone never transfers notes.

## Where it lives

| Path | Responsibility |
|---|---|
| [Overview](../../frontend/src/app/workspace/overview/) | Coordinate Hosts and Keys, preserve drafts across tabs and match key links to host blocks. |
| [Groups](../../frontend/src/app/workspace/groups/) | Filter by scope, edit groups and handle selection drops and context menus. |
| [Organizer](../../frontend/src/app/workspace/organize/) | Edit machine details and individual notes, and reassign detached records. |
| [Workspace API](../../frontend/src/app/workspace/api.ts) | Send the host revision with each desktop request. |
| [Organize use case](../../src-tauri/src/domains/workspace/use_cases/organize.rs) | Validate changes and return the updated snapshot. |
| [Rename use case](../../src-tauri/src/domains/workspace/use_cases/rename.rs) | Match aliases and recover interrupted renames. |
| [Repositories](../../src-tauri/src/domains/workspace/repositories/) | Maintain the SQLite schema, machine identities, memberships and note numbers. |
| [Native tests](../../src-tauri/src/domains/workspace/tests.rs) | Cover persistence, rollback and alias recovery. |
| [Organizer tests](../../frontend/tests/organize.test.tsx) | Cover separate note drafts, group selection and reassignment. |
| [Overview tests](../../frontend/tests/workspace.test.tsx) | Cover tab changes, filtered key links and import refreshes. |

## Constraints

- Wildcards and negations do not identify machines. Matching ignores ASCII case, so `work` and `WORK` cannot claim separate records.
- Diagnostics or an unreadable or malformed report stop reconciliation. An incomplete report cannot clear a pending rename.
- Reassignment requires an attached target with no description, icon, color, notes or memberships. The detached machine keeps its ID and takes the target’s file and alias. The workspace never merges records.

## Coupling

- [Hosts](hosts.md) supplies the report, source labels and file text used for rename recovery. A group filter narrows the list, but an SSH edit still affects every alias on the shared block.
- [Keys](keys.md) supplies inventory links by row in the unfiltered host report. The overview maps links only when revisions match. Importing keys refreshes the inventory without discarding a host draft.
- [Desktop](desktop.md) exposes the revision-bound workspace commands. Keep their arguments and errors aligned with the frontend API.

See the [business rules](../business/ssh-workspace.md) and [workspace design](../design/ssh-workspace.md) for the distinction between SSH settings and local organization.
