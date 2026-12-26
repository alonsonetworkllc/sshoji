---
type: Domain
description: Browse this computer and SSH hosts side by side, copy between them, and delete, rename and create folders.
tags: [ssh, hosts, desktop]
---

# Files

## What it does

Files shows two folder trees side by side and copies between them. Each pane holds this computer or a host saved in the SSH configuration. The interface says **This Mac** on macOS and **This computer** on Linux. Use it to move files between this computer and a server, or between two servers, without typing a transfer command. You can also delete or rename items and create folders in either pane. Files does not edit the contents of a file, but a copy can overwrite files at the destination.

## How it works

The first time you open **Files**, the left pane opens the home folder on this computer and the right pane asks for a host. Each pane offers this computer and every host block with a single literal alias, except the place in the other pane. Two aliases for the same server count as different places.

Opening a host uses the same planning, server key check and authentication as a connection test, but keeps the session and starts SFTP on it. It runs no shell command. If more than one key is assigned, the pane asks which one to use. **Try again** and **Reconnect** keep that key, and **Choose another key** asks again. Rust gives the window a location ID and holds the session itself. Changing the place closes the old location, and a running copy keeps its own reference until it finishes.

A folder's contents load when you expand it or open it as the top of the pane. **Reload** rereads the folders already loaded. Drag selected items to the other pane, or use the copy button below the tree. Dropping on a folder row copies into that folder. Dropping elsewhere copies into the folder the pane shows. Right-click a row to copy it or its path, or empty space for the open folder. This computer also offers **Show in Finder**, or **Show in folder** on Linux. Linux asks the file manager to select the item, and opens its folder if no file manager can.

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
    A["copy_items reads both sides"] --> B{"Are names taken, or would ~/.ssh on this computer change?"}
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

Copies between two hosts pass through this computer. Closing the app stops running copies and deletions, and waits up to 3 seconds for copies to remove their temporary files.

### Delete, rename and create

The three actions are in the context menu and in the buttons below the tree. The Delete key asks the same question as **Delete**.

| Action | On this computer | On a host |
|---|---|---|
| **Move to Trash** or **Delete** | Asks, then moves each selected item to the Trash whole | Asks, then deletes the items and everything in them for good |
| **Rename** | Changes the name of one item in its folder | Same |
| **New folder** | Creates it in the open folder, or in the folder you right-clicked | Same |

The question before a deletion lists every selected item by name, grouped under the path of its folder. On a host, the bar at the bottom shows how many items are gone and can stop the deletion. The result says how many were deleted, names the selected items that are still there and gives the first reason. A selected item that is already gone is skipped without an error. Afterwards the pane reads its folders again.

Rust does nothing on a request that is not confirmed when it is a deletion, or when it changes `~/.ssh` on this computer.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/files/machine.ts`](../../frontend/src/app/files/machine.ts) | Track one copy or deletion at a time, from the first attempt through questions, progress and cancellation. |
| [`frontend/src/app/files/components/`](../../frontend/src/app/files/components) | Show the panes, folder trees, place picker, context menu, progress, the questions before a copy or deletion, and the name dialog. |
| [`frontend/src/app/files/file-types.ts`](../../frontend/src/app/files/file-types.ts) | Pick an icon for a file from its name or ending, using Material Icon Theme. |
| [`frontend/src/app/files/drag.ts`](../../frontend/src/app/files/drag.ts) | Carry selected items from one pane to the other. |
| [`src-tauri/src/apps/desktop/commands/files.rs`](../../src-tauri/src/apps/desktop/commands/files.rs) | Expose the commands to open, list, show in the folder, copy, delete, rename, create a folder, cancel and close. |
| [`src-tauri/src/domains/files/use_cases/`](../../src-tauri/src/domains/files/use_cases) | Open locations, list folders, show items in their folder, run copies and deletions, rename items and create folders. |
| [`src-tauri/src/domains/files/use_cases/copy/plan.rs`](../../src-tauri/src/domains/files/use_cases/copy/plan.rs) | Find name conflicts and changes to `~/.ssh` on this computer, and refuse impossible copies, before anything is written. |
| [`src-tauri/src/domains/files/guard.rs`](../../src-tauri/src/domains/files/guard.rs) | Check names, refuse the home folder and those above it, and notice changes to `~/.ssh` on this computer. |
| [`src-tauri/src/domains/files/copies.rs`](../../src-tauri/src/domains/files/copies.rs) | Track running work, so it can be stopped and a deletion or rename does not meet a copy in the same place. |
| [`src-tauri/src/clients/trash.rs`](../../src-tauri/src/clients/trash.rs) | Move an item to the Trash of macOS or Linux. |
| [`src-tauri/src/domains/files/disk/`](../../src-tauri/src/domains/files/disk) | Give local and SFTP file systems one interface. |
| [`frontend/tests/files.test.tsx`](../../frontend/tests/files.test.tsx) | Cover browsing, selection, dragging, conflict choices, deleting, renaming and new folders. |
| [`src-tauri/src/domains/files/tests.rs`](../../src-tauri/src/domains/files/tests.rs) | Cover copy planning, local copies, deletions, renames and new folders. |
| [`src-tauri/src/domains/files/loopback_tests.rs`](../../src-tauri/src/domains/files/loopback_tests.rs) | Exercise SFTP browsing, copies, deletions and renames against a local SSH server. |

## Constraints

- **A copy into `~/.ssh` on this computer only warns.** The check covers the folder, anything inside it, a link to it and an item that would merge into it. A link elsewhere inside the copied items is not checked. A host's `~/.ssh` gets no warning. After **Replace**, a copy can overwrite any file in a folder the account can write to, even a read-only one, including `config`, `known_hosts`, `authorized_keys` and private keys. Files makes no backup, shows no diff and does not validate keys or their permissions. A private key copied from a file that others can read keeps those permission bits.
- The question lists only the top-level names. Replacing a folder overwrites matching files inside it without naming them.
- A file cannot replace an existing folder, or a folder an existing file. Either clash refuses the whole copy before anything is written.
- **Replace** skips an item that would replace itself, and refuses the copy if the item and the one it replaces contain each other. Copying a folder into itself is allowed and copies what it held at the start.
- Links are copied as links. Devices, sockets and other special files are skipped and counted. Permission bits and modified times carry over, but setuid, setgid and sticky bits do not. A folder that already exists keeps its own permissions.
- Replacing a remote file takes two renames. If the connection drops between them, the original name can be missing, with the old contents left under a hidden name beside it. A dropped connection can also leave a partial hidden file.
- Canceling keeps items that were already copied. A request that goes unanswered for 30 seconds closes the location. **Reconnect** returns the pane to the same folder.
- **A deletion on a host cannot be undone.** Items deleted before you stop it stay deleted.
- Links are deleted as links, and what they point to stays. The home folder and every folder above it cannot be deleted or renamed, even when you reach them through a linked folder. A link to the home folder can be.
- An item that cannot go to the Trash, for example on a drive without one, stays where it is. Files never deletes it for good instead.
- A deletion or rename is refused while a copy or another change uses the same place. Two connections use the same place when they reach the same server over the same route. A server reached both directly and through a jump server counts as two, so nothing keeps those apart. The buttons are off while the bar shows a copy or deletion.
- A name cannot be empty, only spaces, `.` or `..`, or contain `/`. Neither a rename nor a new folder replaces an existing item. Some SFTP servers replace on rename, so an item created there at that same moment can be lost.
- Deleting or renaming in `~/.ssh` on this computer only warns, like a copy into it. A host's `~/.ssh` gets no warning.
- Hosts must meet the same requirements as a connection test, including a known server key. If the server is not in `known_hosts` or its key changed, **Review server key** opens the same dialog as the test. If the key has a passphrase, the same dialog asks for it, unless a test or another pane already did. See [Connections](connections.md).

## Coupling

- [Connections](connections.md) supplies the planner, the authenticated session and the outcome messages shown when a host cannot be opened.
- [Hosts](hosts.md) supplies the report revision and row that identify a host. Rust rereads the configuration before connecting, so a changed file is refused as stale.
- [Workspace](workspace.md) keeps Files mounted across tab changes and supplies the groups in the place picker.
- [Keys](keys.md) imports files dropped from outside the app, even while Files is showing. Only drags between the panes copy files. On macOS both use the same code for the Trash.
- [Desktop](desktop.md) holds open locations and running copies, sends progress to the window and supplies the drag controls.

See the [workspace design](../design/ssh-workspace.md) for the rules on copies and other changes and the [business rules](../business/ssh-workspace.md) for what Files must offer and what a host entry means.
