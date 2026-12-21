---
type: Domain
description: Organize SSH aliases without changing SSH files and view hosts alongside their key inventory.
tags: [workspace, hosts, keys]
---

# Workspace

## What it does

Users can give each literal SSH alias a description, icon, numbered notes and group memberships. A **machine** is a local identity for an alias, not a server or a `Host` block. In `Host work staging`, `work` and `staging` share SSH settings but keep separate notes. The workspace also brings Hosts and Keys together so users can inspect key links without losing a host draft.

## How it works

The machine ID owns the notes and memberships, so changing an alias does not require copying either.

```mermaid
erDiagram
    %% source: docs/design/ssh-workspace.md, src-tauri/src/domains/workspace/repositories/schema.sql
    MACHINE ||--o{ ANNOTATION : owns
    MACHINE ||--o{ MEMBERSHIP : has
    GROUP_NAME ||--o{ MEMBERSHIP : includes
    MACHINE ||--o| PENDING_RENAME : records
```

The desktop command takes the workspace lock and reads the SSH configuration again. It rejects a stale host revision before opening the workspace. Even a workspace read can change `workspace.sqlite3` in the app data directory: the transaction reconciles aliases, applies the requested action and returns a complete snapshot. The organizer replaces its view on success and keeps the editor open with an error on failure.

### Recovering a rename

A file replacement and a SQLite transaction cannot commit together. Before a one-for-one literal alias substitution, the workspace records the proposed alias and hashes of the full source file before and after the edit. The old alias must be unique in the report and belong to the edited file. The new alias must be unused.

The next complete report determines which alias can keep the machine ID.

| Source file at reconciliation | Result |
|---|---|
| Matches the proposed text | Look for the new alias in that file. |
| Matches the original text | Look for the original alias in that file. |
| Missing or matches neither hash | Detach the machine rather than guess. |

The expected alias must still be unique across the report and in the same file. Without a pending rename, the same rule applies to the stored alias. The workspace discards empty detached records. **Manage groups** lists detached records with metadata for explicit reassignment.

### Switching between Hosts and Keys

The overview keeps both tabs mounted. It indexes key links by host block only when the inventory revision matches the host report. A key import refreshes the inventory independently of the host draft.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/workspace/overview/`](../../frontend/src/app/workspace/overview) | Compose the tabs, coordinate editors and map key links to host blocks. |
| [`frontend/src/app/workspace/organize/`](../../frontend/src/app/workspace/organize) | Edit machine details, notes and groups, confirm changes and reassign detached records. |
| [`frontend/src/app/workspace/api.ts`](../../frontend/src/app/workspace/api.ts) | Send revision-bound reads and changes to desktop commands. |
| [`frontend/src/app/workspace/types.ts`](../../frontend/src/app/workspace/types.ts) | Define the frontend snapshot, actions and errors. |
| [`src-tauri/src/apps/desktop/commands/workspace.rs`](../../src-tauri/src/apps/desktop/commands/workspace.rs) | Lock the workspace and check the host revision. |
| [`src-tauri/src/domains/workspace/use_cases/organize.rs`](../../src-tauri/src/domains/workspace/use_cases/organize.rs) | Validate fields and apply actions within the reconciliation transaction. |
| [`src-tauri/src/domains/workspace/use_cases/rename.rs`](../../src-tauri/src/domains/workspace/use_cases/rename.rs) | Match literal aliases and recover interrupted renames. |
| [`src-tauri/src/domains/workspace/repositories/`](../../src-tauri/src/domains/workspace/repositories) | Define the schema, persist machine identities and build snapshots. |
| [`src-tauri/src/clients/sqlite.rs`](../../src-tauri/src/clients/sqlite.rs) | Open the app-local database with foreign keys enabled. |
| [`src-tauri/src/domains/workspace/tests.rs`](../../src-tauri/src/domains/workspace/tests.rs) | Exercise persistence, rollback, ambiguous aliases and rename recovery. |
| [`frontend/tests/organize.test.tsx`](../../frontend/tests/organize.test.tsx) | Check note drafts, memberships and reassignment. |
| [`frontend/tests/workspace.test.tsx`](../../frontend/tests/workspace.test.tsx) | Check tab continuity, filtered key links and import refreshes. |

## Constraints

- Wildcards and negations do not identify machines. Alias matching ignores ASCII case. Duplicate aliases cannot claim an existing machine, even if they point to the same destination.
- Diagnostics or an unreadable or malformed report block reconciliation. An incomplete view must not erase a pending rename.
- Reassignment requires an attached target with no description, icon, notes or memberships. The detached ID takes the target’s file and alias. The workspace never merges records.
- Note numbers belong to a machine. Deleting a note leaves a gap. Deleting a group removes its memberships without changing SSH settings.

## Coupling

- [`docs/wiki/hosts.md`](hosts.md) owns the host report, source text and SSH edits. Changes to alias parsing, source labels or file replacement must preserve the rename checks. Group filters narrow the view, not the scope of a shared block edit.
- [`docs/wiki/keys.md`](keys.md) owns inventory links and import results. Each link’s row refers to the unfiltered host report at the inventory revision.
- [`docs/wiki/desktop.md`](desktop.md) owns the command boundary. Keep command names, revision arguments and errors aligned with the frontend API.

See [`docs/business/ssh-workspace.md`](../business/ssh-workspace.md) for the alias rules and [`docs/design/ssh-workspace.md`](../design/ssh-workspace.md) for the storage and recovery decisions.
