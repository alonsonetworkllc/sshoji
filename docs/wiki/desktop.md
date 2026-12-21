---
type: Domain
description: How the desktop window shares host and key data and calls native SSH and organization commands.
tags: [desktop, frontend, tauri]
---

# Desktop

## What it does

SSHUI lets users switch between Hosts and Keys without leaving the current list or draft. The desktop shell connects both views to local files and machine details through Tauri commands. `Workspace` is the whole screen at `/`. The native `workspace` domain owns only the organization data that OpenSSH cannot store.

## How it works

The screen shares one host report across both tabs. Each frontend adapter calls a separate family of native commands.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md, frontend/src/app/workspace/overview/template.tsx, frontend/src/app/workspace/overview/use-workspace.ts
    %% source: frontend/src/app/hosts/api.ts, frontend/src/app/keys/api.ts, frontend/src/app/workspace/api.ts, src-tauri/src/apps/desktop/mod.rs
    W["Workspace"] --> H["useHostList"]
    W --> K["Keys API"]
    H --> A["Hosts API"]
    H --> O["Workspace API"]
    A -->|invoke| CH["commands::hosts"]
    O -->|invoke| CO["commands::workspace"]
    K -->|invoke| CK["commands::keys"]
    CK -.->|key-import| K
```

`SidebarTabs` keeps both lists mounted. The host list exposes its editor and organization state to Keys. Keys reports when it is editing so the host list and group filters can account for that edit. Both views use the host list’s reload and save callbacks.

`useWorkspace` requests an inventory when a host report is ready or an import requests a refresh. For a new report, the inventory is `undefined` until the first read finishes. A refresh for the same report keeps the previous result visible while it runs. `useWorkspace` ignores superseded requests and turns a failed inventory read into `null` without replacing the host report.

The import picker returns results directly. Dropping files on the `main` window starts the same native import routine, but delivers results through `key-import`. `ImportResults` sits outside the tabs, so the user can see the outcome from either view.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/main.tsx`](../../frontend/src/main.tsx), [`frontend/src/router.ts`](../../frontend/src/router.ts), [`frontend/src/pages/`](../../frontend/src/pages) | Mount the app and route `/` to `Workspace`. |
| [`frontend/src/app/workspace/overview/`](../../frontend/src/app/workspace/overview) | Compose the tabs, coordinate editors and match inventory links to host blocks. |
| [`frontend/src/core/`](../../frontend/src/core) | Provide shared form bindings, motion preferences and localization. Spanish browser locales select Spanish. English is the fallback. |
| [`frontend/src/components/`](../../frontend/src/components) | Share field, tab and table controls, style tokens and list focus behavior. |
| `frontend/src/app/{hosts,keys,workspace}/api.ts` | Map UI operations to Tauri command names and payloads. |
| [`src-tauri/src/apps/desktop/mod.rs`](../../src-tauri/src/apps/desktop/mod.rs) | Register commands, window events and app state for reviews, key locations and pending imports. |
| [`src-tauri/src/apps/desktop/commands/`](../../src-tauri/src/apps/desktop/commands) | Resolve local paths, run blocking work off the UI thread and call Rust use cases. |

## Constraints

- A key link identifies a block by row. `indexKeys` returns no mappings unless the inventory and report revisions match. A row in a newer report could describe another host.
- The native shell resolves the home and app data directories. `save_host` accepts a review ID, not replacement text. Organization commands reread the host report under `workspace_guard` and reject a stale revision before applying an action.
- `useBrowserFocus` looks for a pressed row button when an editor closes and loading finishes. Without one, focus falls back to the first search input or enabled button. Keep the search input inside the list for Cmd+F and Ctrl+F to work there.

## Coupling

- [Hosts](hosts.md) supplies the report, block order and review contract. Changes to block identity affect key mappings and editor reloads.
- [Keys](keys.md) supplies inventory links and import results. Keep the picker response and the `key-import` event payload aligned.
- [Workspace](workspace.md) owns machine details and groups. `changeWorkspace` uses the action’s `type` as the command name, so action names, Rust handlers and desktop registration must change together.
