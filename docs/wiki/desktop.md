---
type: Domain
description: How the desktop window connects host and key lists to native SSH actions and local storage.
tags: [desktop, frontend, tauri]
---

# Desktop

## What it does

The desktop window lets users inspect hosts and keys, test a connection and organize machines. React handles navigation, selection and forms. Rust reads SSH files, runs connection tests and stores organization details in SQLite.

## How it works

The `/` route opens `Workspace`. Both lists share search and selection controls. With focus inside a list and no editor open, Command+F or Ctrl+F selects the search text. When an editor closes and loading finishes, the list leaves focus alone if it’s already inside the list. Otherwise, it focuses the active row or, if that row is gone, the first search field or enabled button.

Tauri registers each native action by name. Rust keeps host reviews, key removal reviews, pending imports and extra key search locations in memory for the session.

The file picker and window drop use the same importer but return results to the window differently.

```mermaid
flowchart LR
    %% source: docs/design/ssh-workspace.md; src-tauri/src/apps/desktop/mod.rs; src-tauri/src/apps/desktop/commands/keys.rs
    A[choose_key_import] -->|Files selected| B[import_files]
    A -->|Cancelled| C[Return empty list]
    D[drop_keys] -->|Drop on main window| B
    B -->|Absolute home path| E[Imports.start for each file]
    B -->|No absolute home path| H[Unavailable result for each file]
    H --> I[Collect import results]
    E --> I
    I -->|Picker| F[Return results to caller]
    I -->|Drop| G[Emit key-import to main window]
```

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/main.tsx`](../../frontend/src/main.tsx), [`frontend/src/pages/index.tsx`](../../frontend/src/pages/index.tsx) | Mount the router and open the workspace. |
| [`frontend/src/core/`](../../frontend/src/core) | Share form bindings, motion preferences and labels. Spanish locales select Spanish. English is the fallback. |
| [`frontend/src/components/templates/data-table/`](../../frontend/src/components/templates/data-table) | Coordinate search, row selection and focus across lists. |
| [`src-tauri/src/apps/desktop/mod.rs`](../../src-tauri/src/apps/desktop/mod.rs), [`src-tauri/src/apps/desktop/commands/`](../../src-tauri/src/apps/desktop/commands) | Register commands and window events, resolve local paths and dispatch work to domain use cases. |
| [`src-tauri/src/clients/sqlite.rs`](../../src-tauri/src/clients/sqlite.rs) | Open `workspace.sqlite3` with foreign keys enabled on each connection. |

## Constraints

- The [main window capability](../../src-tauri/capabilities/key-import.json) allows version lookup, window dragging and event subscription or removal. It grants no direct filesystem, shell or SQL access.
- `read_keys` reads the host configuration again. Its row numbers can refer to different hosts if the file changed since `read_hosts`. Compare revisions before linking keys to host rows.
- Workspace commands reread the configuration under `workspace_guard`. A revision mismatch returns `WorkspaceError::Stale` before the organization action runs.

## Coupling

- [Hosts](hosts.md) supplies the review ID that `save_host` accepts instead of replacement file contents.
- [Keys](keys.md) defines `ImportResult` for both import paths. `trash_key` takes a review ID and removes the moved path from the session’s search locations.
- [Connections](connections.md) receives the saved revision, host row and optional key path through `test_connection`, or the unsaved editor session through `test_host_draft`, and returns an `Outcome`.
- [Workspace](workspace.md) owns machine, key and group metadata. Its commands take the host revision and return the updated workspace.
