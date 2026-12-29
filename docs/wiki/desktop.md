---
type: Domain
description: How the desktop window connects the React interface to native SSH actions, file copies and local storage.
tags: [desktop, frontend, tauri]
---

# Desktop

## What it does

The desktop window lets users inspect hosts and keys, test a connection, organize machines, copy files between computers, delete or rename them, and create folders. React handles navigation, selection and forms. Rust reads SSH files, runs connection tests, copies and other file changes, installs keys on servers, and stores organization details in SQLite.

## How it works

The `/` route opens `Workspace`. The host and key lists share search and selection controls. With focus inside a list and no editor open, Command+F or Ctrl+F selects the search text. When an editor closes and loading finishes, the list leaves focus alone if it’s already inside the list. Otherwise, it focuses the active row or, if that row is gone, the first search field or enabled button.

Command+S or Ctrl+S presses the enabled save or confirm button, and Escape presses **Cancel**. After a save, Command+Z or Ctrl+Z presses **Undo** while the confirmation shows, except in a text field. In a dialog, Command+S or Ctrl+S confirms the edit, except when deleting, generating or importing. Only buttons in the open dialog can answer. A shortcut acts on the form that has focus. Command+N or Ctrl+N presses **New host** or opens **Add keys**, and Command+R or Ctrl+R presses **Reload**. These two ignore the focused form, and Command+R or Ctrl+R never reloads the webview. Tooltips list the keys for the current system. Without a focused form, a shortcut acts only if one button can answer, so with two edits open it does nothing. Escape closes an open dialog or menu, or stays with a search field, before it can cancel an edit.

Tauri registers each native action by name. Rust keeps host reviews, key removal reviews, pending imports, extra key search locations, open file locations, running copies and the signed-in sessions of open key installs in memory for the session.

Drags inside the window use pointer events, because the web view passes native drags to the key importer. Each use of `createPointerDrag` has its own drop targets, so a file cannot land on a group.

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

Only one copy of the app runs. A second start brings the open window to the front. On Linux, a release build started from a terminal runs a detached copy of itself, so the prompt returns. Debug builds stay attached for `pnpm dev`.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/main.tsx`](../../frontend/src/main.tsx), [`frontend/src/pages/index.tsx`](../../frontend/src/pages/index.tsx) | Mount the router and open the workspace. |
| [`frontend/src/core/`](../../frontend/src/core) | Share form bindings, motion preferences and labels. The interface has 11 languages and loads only the one in use: the language chosen in Settings, or the system's. English is the fallback. Each feature keeps its text in `locales/`, one file per language. |
| [`frontend/src/core/platform.ts`](../../frontend/src/core/platform.ts) | Say whether the interface runs on an Apple system. Text, shortcuts and the title bar gap depend on it. |
| [`frontend/src/core/shortcuts.tsx`](../../frontend/src/core/shortcuts.tsx) | Decide which button a keyboard shortcut presses. |
| [`frontend/src/components/templates/data-table/`](../../frontend/src/components/templates/data-table) | Coordinate search, row selection and focus across lists. |
| [`frontend/src/components/ui/drag/pointer-drag.ts`](../../frontend/src/components/ui/drag/pointer-drag.ts) | Move selected items between places in the window. |
| [`frontend/src/components/`](../../frontend/src/components) | Hold the other shared controls, such as dialogs, pickers, tables and tooltips. |
| [`assets/brand/`](../../assets/brand) | Hold the logo drawings and the steps to rebuild the app icons. |
| [`src-tauri/src/apps/desktop/mod.rs`](../../src-tauri/src/apps/desktop/mod.rs), [`src-tauri/src/apps/desktop/commands/`](../../src-tauri/src/apps/desktop/commands) | Register commands and window events, resolve local paths and dispatch work to domain use cases. |
| [`src-tauri/src/apps/desktop/window.rs`](../../src-tauri/src/apps/desktop/window.rs) | Bring the window to the front and leave the terminal on Linux. |
| [`src-tauri/src/domains/mod.rs`](../../src-tauri/src/domains/mod.rs) | Declare the domains and provide `workspace_guard`, the lock shared by host saves, key removal and workspace commands. |
| [`src-tauri/src/clients/open_panel.rs`](../../src-tauri/src/clients/open_panel.rs) | Open the native file and folder windows of macOS and Linux. |
| [`src-tauri/src/clients/program.rs`](../../src-tauri/src/clients/program.rs) | Start other programs without the variables an AppImage sets for itself. |
| [`src-tauri/src/domains/terminals/`](../../src-tauri/src/domains/terminals) | Find the installed terminals and open a host in one. `launcher.rs` covers macOS and `launcher/linux.rs` covers Linux. |
| [`src-tauri/src/clients/sqlite.rs`](../../src-tauri/src/clients/sqlite.rs) | Open `workspace.sqlite3` with foreign keys enabled on each connection. |

## Constraints

- The main window capability ([`src-tauri/capabilities/key-import.json`](../../src-tauri/capabilities/key-import.json)) allows version lookup, window dragging and event subscription or removal. It grants no direct filesystem, shell or SQL access. The Files commands do accept paths the user browses to, and Rust reads and writes there with the user's own permissions.
- `read_keys` reads the host configuration again. Its row numbers can refer to different hosts if the file changed since `read_hosts`. Compare revisions before linking keys to host rows.
- Host saves, key removal and workspace commands share `workspace_guard`, because SQLite transactions can't protect SSH file changes. It doesn't wait: if the lock is held, the action fails and the user must retry. Workspace commands then reread the configuration, and a revision mismatch returns `WorkspaceError::Stale` before the organization action runs.

## Coupling

- [Hosts](hosts.md) supplies the review ID that `save_host` accepts instead of replacement file contents.
- [Keys](keys.md) defines `ImportResult` for both import paths. `trash_keys` takes a review ID and removes each moved path from the session’s search locations.
- [Connections](connections.md) receives the saved revision, host row and optional key path through `test_connection`, or the unsaved editor session through `test_host_draft`, and returns an `Outcome`.
- [Files](files.md) identifies open places by ID. `copy_items` and `delete_items` report progress over a Tauri channel, and both are stopped when the app exits.
- [Workspace](workspace.md) owns machine, key and group metadata. Its commands take the host revision and return the updated workspace.
