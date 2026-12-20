# SSH workspace


## Problem


A machine may be known by an alias in one file and use a key stored elsewhere. Finding the right configuration means searching files by hand. A mistaken edit can change which settings OpenSSH uses for other machines.

## Goals / Non-goals


- **Goals:** Show where a host's settings come from, make deliberate edits, and let users find a key from a host or a host from a key. Keep personal organization independent of OpenSSH syntax.
- **Non-goals:** Running terminal sessions, connecting to servers, testing credentials, installing remote keys, managing an agent, editing system configuration or syncing secrets.

## Proposed behavior


Given this configuration, searching for `reports` shows the alias, destination, account, source file and the key outside `~/.ssh`.

    Host reports
        HostName reports.example.org
        User analyst
        IdentityFile "~/Work Keys/reports.pem"

The user drops `quarterly.pem` from Downloads into Keys. SSHUI imports the file into `~/.ssh` and leaves the download intact. The existing host still points to its original key. Only assigning the imported key to `reports` and approving the file diff changes `IdentityFile`.

The user can put `reports` in Finance, add a note and choose an icon. Reopening the app restores that context. Opening the SSH file in an editor shows only the approved SSH changes.

Hosts supports search, creation, editing and organization. Search matches aliases, destinations, users, key paths, groups and descriptions. Reload reads the files again. Keys still shows a reference panel. Key management is planned.

## Business rules


- [Hosts](../business/ssh-workspace.md#hosts): edit the original files and keep presentation data in a separate local database.
- [Keys](../business/ssh-workspace.md#keys): resolve identity paths in both directions and separate key import from host assignment.

## Assumptions


- The request to put a dropped key in `~/.ssh` does not say to delete the original. Copy rather than move. Moving would need explicit deletion consent and recovery behavior.
- Groups can overlap. Restricting a machine to one group would prevent organizing by both client and environment.

## Design


### Ownership


React follows the [frontend architecture](../../frontend/AGENTS.md#architecture). Use the existing Hosts and Keys sections, TanStack Table for lists and TanStack Form for edits. XState owns the transition from preview to approval, cancellation or conflict recovery. LogosDX Observer delivers events without keeping a second copy of the workflow. Keep local file operations behind Tauri commands, not a loopback HTTP service. Follow the [Rust boundaries](../../AGENTS.md#native-code). No command accepts arbitrary scripts or SQL.

The two stores answer different questions. Neither replaces the other.

| Question | Authority | What the UI receives |
|---|---|---|
| What settings were declared? | User config and permitted includes | Blocks, ordered directives, locations and diagnostics |
| Which keys are referenced or available? | Identity directives and user-approved local files | Paths, public fingerprints where available and status |
| How did I organize this machine? | App-local SQLite | Description, icon, annotations and group memberships |

### Inspect and edit hosts


The desktop calls `read_hosts()` without arguments. Rust reads `~/.ssh/config` and permitted includes under `~/.ssh`. It returns the read status, ordered blocks with source locations and declared settings, and diagnostics. The list does not receive the raw configuration. An include outside the SSH folder needs approval and stays unread. A reference to an outside `IdentityFile` is just a path, not permission to open it.

[OpenSSH](https://man.openbsd.org/ssh_config) normally takes the first value it finds. Multiple `IdentityFile` directives accumulate. Preserve order, quoting, comments, source boundaries and unrecognized options. A list sort must never become file order. Expand permitted includes in place, detect cycles and report partial reads. Never run config-supplied commands, including `Match exec`, to discover settings. Label anything that cannot be resolved statically.

**New host** appends a declaration to `~/.ssh/config`. **Edit** changes one `Host` block in its original file, even when several blocks use the same alias. A shared header stays together. `Host *` matches every host. Check the scope of a rule before changing it. Global settings outside a block, conditional declarations, blocks that contain `Include` and files included more than once are read-only. Open **Read only** to see the reason.

The common fields show the first value for each setting and every identity file. **All directives** opens a searchable form. Switch to **Block text** to edit the header, comments and directives together. `read_host_block` returns only that block to the local editor. Commands and comments may contain secrets. The app does not run commands or read key files. **Apply changes** updates the draft, not the file. Do not insert another `Host`, `Match` or `Include`.

`preview_host_block` identifies the source by the revision and row from `read_hosts`, not the sorted table position. Review the file, line numbers, changed text and earlier rules that may take precedence. `save_host` accepts only the current preview ID. If the files change, reload and review the draft against the new contents. If the original block is no longer unique, reopen it from the list. Cancel does not write anything.

Only an approved change to an unchanged, safe source may replace a file.

```mermaid
flowchart TD
    A["Edit or create host"] --> B{"Safe target and<br/>valid draft?"}
    B -->|No| C["Explain and keep draft"]
    B -->|Yes| D["Preview file diff"]
    D -->|Cancel| E["No write"]
    D -->|Approve| F{"Source still matches?"}
    F -->|No| C
    F -->|Yes| G["Back up and replace<br/>one file atomically"]
    G -->|Failure| C
    G -->|Success| H["Read both views again"]
```

The first save creates a private config if it is missing. An inaccessible or malformed file is not empty. Check the file's identity, ownership and contents before replacing it. Back up the original under `~/.sshui/backups/`, outside the include tree. The save confirmation shows the backup path. To undo a change, compare that backup with the current file and restore the desired lines.

### Organize machines


Choose **Organize** next to a literal alias to give it an icon, description, notes and group memberships. Aliases on a shared `Host` line have separate notes. Filtering by group narrows the list, but **Edit** still changes the entire SSH block. Choose **Manage groups** to change groups or reassign notes after an external edit. Deleting a group removes memberships, not machines or SSH settings.

The workspace lives in `workspace.sqlite3` in the app data directory. Organization changes never write to SSH files. Each annotation belongs to one machine.

```mermaid
erDiagram
    MACHINE ||--o{ ANNOTATION : receives
    MACHINE ||--o{ MEMBERSHIP : participates_in
    GROUP_NAME ||--o{ MEMBERSHIP : includes
```

Give each annotated or grouped machine a stable local identity independent of file position and destination. Store an optional description and icon on that identity. Number annotations within their machine. Retain the link through an in-app rename. Never infer a match from a shared destination. If the link becomes ambiguous, hold the metadata for explicit reassignment.

A database transaction cannot commit a file replacement. Record the pending association before a rename and reconcile it against the saved source on restart. If SQLite is unavailable, keep readable hosts visible and block changes requiring metadata reconciliation until recovery. Never report both stores saved when only one succeeded.

### Discover and assign keys


Inspect the SSH folder, approved external references and user-selected directories, not the whole disk. Distinguish key files, public companions, certificates, missing paths and unresolved expressions. Report file paths separately even if two public fingerprints match. Map explicit, inherited and possible default identities separately. Neither a path nor a fingerprint proves that a server accepts a key.

| Action | File effect | Host effect |
|---|---|---|
| Discover | Read approved locations only | None |
| Drop or choose a key | Validate in Rust and copy under a safe basename | None |
| Generate a pair | Use a vetted local implementation, default Ed25519 | None |
| Assign or remove a mapping | Apply the approved configuration diff | Refresh both views without deleting key files |

Use exclusive creation with user-only protection from the first byte. Reject unsafe links. Never overwrite a destination. Offer reuse of a verified duplicate or a different name. Clean up incomplete outputs without deleting pre-existing files. Do not expose private key bytes to the webview. Keep secrets out of SQLite, arguments, diagnostics and previews.

## Alternatives and tradeoffs


| Approach | Benefits | Costs or risks |
|---|---|---|
| Preserve source files and apply targeted edits | Works with external editors and the existing CLI | Requires source tracking, conflict checks and a conservative editor |
| Import everything into SQLite and regenerate config | Simple queries and edits | Can lose comments, change precedence or overwrite external work |
| Use only an app-managed include | Isolates new declarations | Existing blocks still need editing and include position changes precedence |
| Delegate inspection to `ssh -G` | Reports resolved options for a known alias | Cannot enumerate source blocks or safely assume `Match exec` is inert |

Choose targeted edits. The [OpenSSH configuration rules](https://man.openbsd.org/ssh_config#Host) make source order meaningful. The extra parsing work is preferable to silently changing the user's connections. Register each native action in the [desktop entry point](../../src-tauri/src/apps/desktop/mod.rs).

## Open decisions


No product choice blocks planning. Before implementing a slice, confirm its public command and database contracts. Evaluate parser fidelity against the preservation fixtures before adopting a parser. Verify private file creation on each target OS before enabling key writes there.
