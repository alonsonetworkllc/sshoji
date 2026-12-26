---
type: Domain
description: Find, import and generate SSH keys, review host assignments and move unused files to Trash.
tags: [ssh, keys, hosts]
---

# Keys

## What it does

Keys shows where each SSH key lives and which hosts may use it. Use it to distinguish copies of the same key, investigate a missing file or change a host’s `IdentityFile` entries. A matching fingerprint does not prove that a server accepts the key.

## How it works

Changing a host assignment and moving a key file are separate actions.

| Action | Effect on files | Effect on hosts |
|---|---|---|
| Discover | Inspect files in place | Show references without editing them |
| Import | Copy a private key into `~/.ssh` | None |
| Show a key stored elsewhere | List it until the app quits, without copying it | None |
| Add a key folder | Save its path and list its keys every time, without copying them | None |
| Forget a folder | Stop listing its keys and delete nothing | None |
| Generate | Create a private key and its `.pub` file in `~/.ssh` | None |
| Assign with **+** | Leave key files in place | Choose hosts listed by group, then review an additional `IdentityFile` for each one |
| Remove beside a host | Leave key files in place | Review removal of the selected declaration only |
| Right-click a key and choose **Move to Trash** | Move only the reviewed file after confirmation | Refuse the move if any host may use it |

The inventory keeps separate rows for different paths, even when fingerprints match. Select a host under a key to open it in **Hosts**.

When the SSH configuration changes outside the app, the last inventory stays listed while Rust scans again, so the search and selection survive. Actions that edit hosts wait until the inventory and host report have the same revision. **Reload** hides the list while the SSH configuration is read, which resets the selection. The last inventory then returns until the key scan finishes.

To import, use the file picker or drop files anywhere on the window. A drop imports keys whichever tab is showing, including Files.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md, src-tauri/src/domains/keys/use_cases/inventory.rs, src-tauri/src/domains/keys/use_cases/inventory/mappings.rs
    A["IdentityFile declaration"] --> B{"Literal path?"}
    B -->|Yes| C["Inspect file by path"]
    B -->|No| D["Show unresolved<br/>expression"]
    E["~/.ssh and<br/>selected folders"] --> C
    F["Individually<br/>selected file"] --> C
    C --> G["Attach host references"]
    D --> G
    G --> H["Show explicit,<br/>inherited, conditional<br/>and possible default<br/>identities"]
```

Selecting a file grants access to that file for the session, not its parent directory. `IdentityFile none` creates no file row. When it applies unconditionally to an alias, the scanner skips default identity mappings for that alias. Unresolved expressions remain visible but cannot be assigned as file paths.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/keys/list/`](../../frontend/src/app/keys/list) | Search paths, inspect warnings, select hosts and review file removal. |
| [`frontend/src/app/keys/import/`](../../frontend/src/app/keys/import) and [`frontend/src/app/keys/generate/`](../../frontend/src/app/keys/generate) | Collect a destination name and generation options. |
| [`src-tauri/src/domains/keys/probe.rs`](../../src-tauri/src/domains/keys/probe.rs) | Inspect files and classify key material in Rust. |
| [`src-tauri/src/domains/keys/use_cases/inventory.rs`](../../src-tauri/src/domains/keys/use_cases/inventory.rs) and [`src-tauri/src/domains/keys/use_cases/inventory/mappings.rs`](../../src-tauri/src/domains/keys/use_cases/inventory/mappings.rs) | Scan approved locations and match identities to host blocks. |
| [`src-tauri/src/domains/keys/use_cases/`](../../src-tauri/src/domains/keys/use_cases) | Import, generate, repair permissions and review or move a file to Trash. |
| [`frontend/tests/keys.test.tsx`](../../frontend/tests/keys.test.tsx) | Exercise assignment review, file actions and stale selections. |

## Constraints

- Private key contents stay in Rust. Generation defaults to Ed25519 without a passphrase. Enable passphrase protection to encrypt the private key.
- Import, generation, permission repair and Trash require macOS in production. **Fix permissions** sets an eligible private file to `0600`.
- In Keys, only unassigned key files directly under `~/.ssh` qualify for Trash. An incomplete scan, unresolved identity or changed configuration blocks removal. Agent sockets, such as those in `~/.ssh/agent`, do not make a scan incomplete. For inherited or default identities, change the SSH settings that select the file first.

## Coupling

[Hosts](hosts.md) supplies the configuration revision and host blocks. Keys uses the same review and approval process for `IdentityFile` edits. If the remaining hosts change during a multi-host assignment, select them again. [Desktop](desktop.md) connects the Keys interface ([`frontend/src/app/keys/api.ts`](../../frontend/src/app/keys/api.ts)) to native actions and location pickers.

[Workspace](workspace.md) loads the inventory in [`frontend/src/app/workspace/overview/use-workspace.ts`](../../frontend/src/app/workspace/overview/use-workspace.ts), keeps the last one during a rescan and matches key links to host blocks by revision and row. It also stores each key's groups, icon and color by file path. A move to Trash is refused while another workspace change is being saved.

[Connections](connections.md) loads and classifies a key through the key probe before it authenticates. Keys shows its **Test connection** button beside hosts under a private key.

[Files](files.md) uses the key links to offer a choice when a host has several identities. It can copy, overwrite, rename or move key files to the Trash on This Mac, in `~/.ssh` as elsewhere, and delete them permanently on a host. It does so without the checks described here, so it can remove a key that a host still uses. For `~/.ssh` on This Mac, it only warns first.
