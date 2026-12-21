---
type: Domain
description: How the desktop window shares host and key data and calls native SSH and organization commands.
tags: [desktop, frontend, tauri]
---

# Desktop

## What it does

The desktop window lets users work with hosts and keys side by side in two tabs. Both tabs use the same host report, so changing a key assignment opens the same editor and review flow as editing the host directly. Generating or importing a key refreshes the inventory without changing the host configuration.

## How it works

The `/` route opens `Workspace`. Its `useWorkspace` hook waits for the host list to finish loading a report before calling `read_keys`. Rust reads the host configuration again to find key references and scans the locations selected in this session. The two reads can see different revisions.

The refresh path depends on what changed. A host save or an added search location reloads the report. A new key only needs another inventory read.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md; frontend/src/app/workspace/overview/use-workspace.ts; frontend/src/app/workspace/overview/template.tsx; frontend/src/app/keys/list/use-key-list.ts; frontend/src/app/keys/generate/use-generate.ts; frontend/src/app/keys/import/use-imports.ts; frontend/src/app/keys/import/use-result.ts; src-tauri/src/apps/desktop/commands/keys.rs
    A[Open workspace, reload, save host or add location] --> B[Load host report]
    B --> C[Read key inventory]
    D[Generate, import or reuse a key] --> E[Request inventory refresh]
    E --> C
    C --> F{Revisions match?}
    F -->|Yes| G[Map key links to host blocks in both tabs]
    F -->|No| H[Withhold mappings and disable assignment edits]
```

`GenerateKey` sends `name`, `comment`, `passphrase` and `allowEmpty` through `generate_key`. The native command wraps the passphrase in `Zeroizing` and runs generation on a blocking worker. On success the form resets, shows the two paths and fingerprint, and calls `refreshKeys`. The result describes the new pair. It does not replace the inventory.

The native picker returns import results directly. Window drops deliver the same result shape through `key-import`. `Workspace` listens above the tabs, so a drop does not depend on the Keys tab being open. A batch triggers a refresh if any item was imported. Resolving a conflict refreshes the inventory on `imported` or `reused`.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/main.tsx`](../../frontend/src/main.tsx), [`frontend/src/router.ts`](../../frontend/src/router.ts), [`frontend/src/pages/`](../../frontend/src/pages) | Mount the app and route `/` to `Workspace`. |
| [`frontend/src/app/workspace/overview/`](../../frontend/src/app/workspace/overview) | Coordinate tabs, editors, import results and inventory reads. |
| [`frontend/src/core/`](../../frontend/src/core) | Share form bindings, motion preferences and localization. Spanish browser locales select Spanish. English is the fallback. |
| [`frontend/src/components/`](../../frontend/src/components) | Share field, tab and table controls, style tokens and list focus behavior. |
| [`frontend/src/app/hosts/api.ts`](../../frontend/src/app/hosts/api.ts), [`frontend/src/app/keys/api.ts`](../../frontend/src/app/keys/api.ts), [`frontend/src/app/workspace/api.ts`](../../frontend/src/app/workspace/api.ts) | Map UI actions to native commands, payloads and events. |
| [`src-tauri/src/apps/desktop/mod.rs`](../../src-tauri/src/apps/desktop/mod.rs) | Register commands, window events and session state for reviews, key locations and pending imports. |
| [`src-tauri/src/apps/desktop/commands/`](../../src-tauri/src/apps/desktop/commands) | Resolve local paths and dispatch blocking work to Rust use cases. |
| [`src-tauri/capabilities/key-import.json`](../../src-tauri/capabilities/key-import.json) | Allow the main window to subscribe and unsubscribe from events. |

## Constraints

- A key link identifies a block by row. If the configuration changed between reads, that row might now describe another host. `indexKeys` requires matching revisions, and the Keys tab blocks assignment edits on stale data.
- `useWorkspace` ignores superseded reads and only exposes a snapshot for the report object that requested it. A refresh for the same report keeps the previous inventory visible until the read finishes. `undefined` means loading and `null` means unavailable.
- Outside an editor, Command+F or Ctrl+F selects the list search field. When an editor closes, `useBrowserFocus` waits for loading to finish. If focus is outside the list, it prefers the pressed row button, then the first search field or enabled button.

## Coupling

- [Hosts](hosts.md) owns block order, revisions and review sessions. `save_host` takes a review ID rather than replacement file contents. Changes to block identity affect both tabs.
- [Keys](keys.md) owns generation, import and inventory links. Keep `generate_key` and its caller aligned on empty-passphrase consent and returned metadata. The picker and `key-import` listener share the import result contract.
- [Workspace](workspace.md) owns machine details and groups. `changeWorkspace` uses the action’s `type` as the native command name and sends the revision with the remaining fields.
