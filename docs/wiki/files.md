---
type: Domain
description: Browse This Mac and SSH hosts side by side and copy files and folders between them.
tags: [ssh, hosts, desktop]
---

# Files

## What it does

Files shows two folder trees side by side and copies between them. Each pane holds This Mac or a host saved in the SSH configuration. Use it to move files between this computer and a server, or between two servers, without typing a transfer command. It does not create, rename or delete items as actions of their own, but a copy can overwrite files at the destination.

## How it works

The first time you open **Files**, the left pane opens the home folder on This Mac and the right pane asks for a host. Each pane offers This Mac and every host block with a single literal alias, except the place in the other pane. Two aliases for the same server count as different places.

Opening a host uses the same planning, server key check and authentication as a connection test, but keeps the session and starts SFTP on it. It runs no shell command. If more than one key is assigned, the pane asks which one to use. Rust gives the window a location ID and holds the session itself. Changing the place closes the old location, and a running copy keeps its own reference until it finishes.

A folder's contents load when you expand it or open it as the top of the pane. **Reload** rereads the folders already loaded. Drag selected items to the other pane, or use the copy button below the tree. Dropping on a folder row copies into that folder. Dropping elsewhere copies into the folder the pane shows. Right-click a row to copy it or its path, or empty space for the open folder. This Mac also offers **Show in Finder**.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md
    %% source: frontend/src/app/files/machine.ts
    %% source: frontend/src/app/files/components/copy-question.tsx
    %% source: frontend/src/app/files/use-files.ts
    %% source: src-tauri/src/domains/files/use_cases/copy.rs
    %% source: src-tauri/src/domains/files/use_cases/copy/plan.rs
    accTitle: Copy items to the other pane
    accDescr: Rust checks for taken names and changes to the SSH folder here before it writes. The user answers once for the whole copy.
    A["copy_items reads both sides"] --> B{"Are names taken, or would ~/.ssh on this Mac change?"}
    B -->|No| E["Write each file to a hidden temporary name"]
    B -->|Yes| C["Return the question without writing"]
    C --> D{"CopyQuestion"}
    D -->|Cancel| Z["Nothing changes"]
    D -->|Copy, Skip, Keep both or Replace| P["copy_items plans again with that choice"]
    P --> E
    E --> F["Set permissions and modified time"]
    F --> G["Rename to the final name"]
    G -->|More items| E
    G -->|Done| H["Reread panes that show the destination"]
```

**Keep both** adds a number to the copied item's name, starting at 2. **Skip** leaves out the items whose names are taken. **Replace** merges a folder into the existing one: it overwrites files with the same name inside and leaves other files in place.

Copies between two hosts pass through this computer. Closing the app stops running copies and waits up to 3 seconds for them to remove their temporary files.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/files/machine.ts`](../../frontend/src/app/files/machine.ts) | Track one copy at a time, from the first attempt through questions, progress and cancellation. |
| [`frontend/src/app/files/components/`](../../frontend/src/app/files/components) | Show the panes, folder trees, place picker, context menu, progress and copy question. |
| [`frontend/src/app/files/file-types.ts`](../../frontend/src/app/files/file-types.ts) | Pick an icon for a file from its name or ending, using Material Icon Theme. |
| [`frontend/src/app/files/drag.ts`](../../frontend/src/app/files/drag.ts) | Carry selected items from one pane to the other. |
| [`src-tauri/src/apps/desktop/commands/files.rs`](../../src-tauri/src/apps/desktop/commands/files.rs) | Expose the commands to open, list, show in Finder, copy, cancel and close. |
| [`src-tauri/src/domains/files/use_cases/`](../../src-tauri/src/domains/files/use_cases) | Open locations, list folders, show items in Finder and run copies. |
| [`src-tauri/src/domains/files/use_cases/copy/plan.rs`](../../src-tauri/src/domains/files/use_cases/copy/plan.rs) | Find name conflicts and changes to `~/.ssh` on This Mac, and refuse impossible copies, before anything is written. |
| [`src-tauri/src/domains/files/disk/`](../../src-tauri/src/domains/files/disk) | Give local and SFTP file systems one interface. |
| [`frontend/tests/files.test.tsx`](../../frontend/tests/files.test.tsx) | Cover browsing, selection, dragging and conflict choices. |
| [`src-tauri/src/domains/files/tests.rs`](../../src-tauri/src/domains/files/tests.rs) | Cover copy planning and copies between local folders. |
| [`src-tauri/src/domains/files/loopback_tests.rs`](../../src-tauri/src/domains/files/loopback_tests.rs) | Exercise SFTP browsing and copies against a local SSH server. |

## Constraints

- **A copy into `~/.ssh` on This Mac only warns.** The check covers the folder, anything inside it, a link to it and an item that would merge into it. A link elsewhere inside the copied items is not checked. A host's `~/.ssh` gets no warning. After **Replace**, a copy can overwrite any file in a folder the account can write to, even a read-only one, including `config`, `known_hosts`, `authorized_keys` and private keys. Files makes no backup, shows no diff and does not validate keys or their permissions. A private key copied from a file that others can read keeps those permission bits.
- The question lists only the top-level names. Replacing a folder overwrites matching files inside it without naming them.
- A file cannot replace an existing folder, or a folder an existing file. Either clash refuses the whole copy before anything is written.
- **Replace** skips an item that would replace itself, and refuses the copy if the item and the one it replaces contain each other. Copying a folder into itself is allowed and copies what it held at the start.
- Links are copied as links. Devices, sockets and other special files are skipped and counted. Permission bits and modified times carry over, but setuid, setgid and sticky bits do not. A folder that already exists keeps its own permissions.
- Replacing a remote file takes two renames. If the connection drops between them, the original name can be missing, with the old contents left under a hidden name beside it. A dropped connection can also leave a partial hidden file.
- Canceling keeps items that were already copied. A request that goes unanswered for 30 seconds closes the location. **Reconnect** returns the pane to the same folder.
- Hosts must meet the same requirements as a connection test, including a known server key and an unlocked private key. For a server that is not in `known_hosts`, **Review server key** opens the same trust dialog. See [Connections](connections.md).

## Coupling

- [Connections](connections.md) supplies the planner, the authenticated session and the outcome messages shown when a host cannot be opened.
- [Hosts](hosts.md) supplies the report revision and row that identify a host. Rust rereads the configuration before connecting, so a changed file is refused as stale.
- [Workspace](workspace.md) keeps Files mounted across tab changes and supplies the groups in the place picker.
- [Keys](keys.md) imports files dropped from outside the app, even while Files is showing. Only drags between the panes copy files.
- [Desktop](desktop.md) holds open locations and running copies, sends progress to the window and supplies the drag controls.

See the [workspace design](../design/ssh-workspace.md) for the copy rules and the [business rules](../business/ssh-workspace.md) for what Files must offer and what a host entry means.
