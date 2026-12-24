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
| Show a key or folder stored elsewhere | List it until the app quits, without copying it | None |
| Generate | Create a private key and its `.pub` file in `~/.ssh` | None |
| Assign with **+** | Leave key files in place | Choose hosts listed by group, then review an additional `IdentityFile` for each one |
| Remove beside a host | Leave key files in place | Review removal of the selected declaration only |
| Right-click a key and choose **Move to Trash** | Move only the reviewed file after confirmation | Refuse the move if any host may use it |

The inventory keeps separate rows for different paths, even when fingerprints match. Select a host under a key to open it in **Hosts**.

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
| [Key list](../../frontend/src/app/keys/list/) | Search paths, inspect warnings, select hosts and review file removal. |
| [Import](../../frontend/src/app/keys/import/) and [Generate](../../frontend/src/app/keys/generate/) | Collect a destination name and generation options. |
| [Key probe](../../src-tauri/src/domains/keys/probe.rs) | Inspect files and classify key material in Rust. |
| [Inventory](../../src-tauri/src/domains/keys/use_cases/inventory.rs) and [mappings](../../src-tauri/src/domains/keys/use_cases/inventory/mappings.rs) | Scan approved locations and match identities to host blocks. |
| [Native actions](../../src-tauri/src/domains/keys/use_cases/) | Import, generate, repair permissions and review or move a file to Trash. |
| [Keys tests](../../frontend/tests/keys.test.tsx) | Exercise assignment review, file actions and stale selections. |

## Constraints

- Private key contents stay in Rust. Generation defaults to Ed25519 without a passphrase. Enable passphrase protection to encrypt the private key.
- Import, generation, permission repair and Trash require macOS in production. **Fix permissions** sets an eligible private file to `0600`.
- Only unassigned key files directly under `~/.ssh` qualify for Trash. An incomplete scan, unresolved identity or changed configuration blocks removal. Agent sockets, such as those in `~/.ssh/agent`, do not make a scan incomplete. For inherited or default identities, change the SSH settings that select the file first.

## Coupling

[Hosts](hosts.md) supplies the configuration revision and host blocks. Keys uses the same review and approval process for `IdentityFile` edits. If the remaining hosts change during a multi-host assignment, select them again. [Desktop](desktop.md) connects the [Keys interface](../../frontend/src/app/keys/api.ts) to native actions and location pickers.
