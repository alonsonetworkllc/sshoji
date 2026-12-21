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

Choose **Hosts** or **Keys** in the sidebar. Use the arrow keys to move through the list. The adjacent pane shows the selected item, so comparing machines or keys does not require opening and closing an editor. Switching sections keeps the current search, selection and draft. **Reload** reads the files again.

In **Hosts**, choose a group in the sidebar or search for an alias, destination, user, port, key path, group, description or annotation. Click a value in the inspector to change an SSH setting. **Organize** changes local details, group membership and annotations. **Keys** shows the hosts that reference each file. Selecting a file for discovery leaves it in place. Importing makes a private copy.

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


The desktop calls `read_hosts()` without arguments. Rust reads `~/.ssh/config` and permitted includes under `~/.ssh`. It returns the read status, ordered blocks with source locations and declared settings, and diagnostics. The list does not receive the raw configuration. An include outside the SSH folder needs approval and stays unread. The host reader reports identity paths without opening them. The key inventory inspects exact literal references, including those outside `~/.ssh`.

[OpenSSH](https://man.openbsd.org/ssh_config) normally takes the first value it finds. Multiple `IdentityFile` directives accumulate. Preserve order, quoting, comments, source boundaries and unrecognized options. A list sort must never become file order. Expand permitted includes in place, detect cycles and report partial reads. Never run config-supplied commands, including `Match exec`, to discover settings. Label anything that cannot be resolved statically.

**New host** appends a declaration to `~/.ssh/config`. Editing an existing host changes one `Host` block in its original file, even when several blocks use the same alias. A shared header stays together. `Host *` matches every host. Check the scope of a rule before changing it. Global settings outside a block, conditional declarations, blocks that contain `Include` and files included more than once are read-only. The inspector shows why a block is read-only.

Edit the alias, connection settings and identity paths where they appear. The inspector lists additional directives in source order. It shows recognized scalar values but hides arbitrary arguments until you reveal them. Edit settings with switches, number fields or text fields. Values like `5m` and `accept-new` stay as text.

**Save** and **Cancel** appear when a value changes. Save opens a review dialog over the draft. **Back to edit** or Escape closes the dialog without discarding changes. **Save changes** writes the reviewed diff. Cancel in the inspector restores the original values in the same pane. Reverting all changes also lets you switch hosts again.

**All directives** lists configured settings in source order, then the remaining options. Search by name. Each row explains what the option does. Type in the field or flip a switch to set it. **Not set** leaves the option out of this block. **No** writes an explicit `no`, which can override a later rule. Remove a setting to leave it unspecified.

Switch to **Block text** to edit the header, comments and directives together. `read_host_block` returns only that block to the local editor. Commands and comments may contain secrets. The editor does not run commands or open key files. **Apply changes** updates the host draft, not the file. Do not insert another `Host`, `Match` or `Include`.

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
    F -->|Yes| G["Create privately or back up<br/>and replace the existing file"]
    G -->|Failure| C
    G -->|Success| H["Read both views again"]
```

The first save creates a private config if it is missing. An inaccessible or malformed file is not empty. Check the file's identity, ownership and contents before replacing it. Back up the original under `~/.sshui/backups/`, outside the include tree. The save confirmation shows the backup path. To undo a change, compare that backup with the current file and restore the desired lines.

### Organize machines


Choose **Organize** next to a literal alias to give it an icon, description, notes and group memberships. Aliases on a shared `Host` line have separate notes. Filtering by group narrows the list, but editing a setting still affects every alias on the shared SSH block. Choose **Manage groups** to change groups or reassign notes after an external edit. Deleting a group removes memberships, not machines or SSH settings.

The workspace lives in `workspace.sqlite3` in the app data directory. Organization changes never write to SSH files. Each annotation belongs to one machine.

```mermaid
erDiagram
    MACHINE ||--o{ ANNOTATION : receives
    MACHINE ||--o| PENDING_RENAME : awaits
    MACHINE ||--o{ MEMBERSHIP : participates_in
    GROUP_NAME ||--o{ MEMBERSHIP : includes
```

Give each annotated or grouped machine a stable local identity independent of file position and destination. Store an optional description and icon on that identity. Number annotations within their machine. Retain the link through an in-app rename. Never infer a match from a shared destination. If the link becomes ambiguous, hold the metadata for explicit reassignment.

A database transaction cannot commit a file replacement. Record the pending association before a rename and reconcile it against the saved source on restart. If SQLite is unavailable, keep readable hosts visible and block changes requiring metadata reconciliation until recovery. Never report both stores saved when only one succeeded.

### Discover and assign keys


`read_keys` inspects `~/.ssh`, exact literal identity paths and locations selected through `choose_key_file` or `choose_key_folder`. Selecting a location grants read access for this session. It does not copy files or authorize a scan of the parent directory. Private key contents never leave Rust. A public fingerprint can appear at several paths.

Inspect explicit, inherited, conditional and possible default identities separately. Neither a path nor a fingerprint proves that a server accepts a key. Choose a machine from Keys to change its explicit identities, or edit the host directly. Review the configuration diff before saving. Removing an identity from a host leaves the file on disk.

| Action | File effect | Host effect |
|---|---|---|
| Discover | Read approved locations only | None |
| Drop or choose a key | Validate in Rust and copy under a safe basename | None |
| Generate a pair | Use a vetted local implementation, default Ed25519 | None |
| Assign or remove a mapping | Apply the approved configuration diff | Refresh both views without deleting key files |

On macOS, drop private keys onto the window or use the import picker in **Keys**. Check each result for the original and destination paths. SSHUI checks the key format, not the filename extension. It can recognize a locked OpenSSH container without unlocking it. Public keys, certificates and unsupported encrypted PEM files are not importable.

If a name is taken, choose another name. Reuse is available only for an existing private copy with identical bytes. A matching public fingerprint alone is not enough: two copies can have different passphrases.

To create an Ed25519 pair on macOS, choose **Generate** in **Keys**. Enter a file name, an optional public comment and a passphrase. Confirm the passphrase, or explicitly choose to leave the private key unencrypted. If either the private name or its `.pub` companion already exists, choose a different name. After creation, compare the public fingerprint and assign the key separately.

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


Use `choose_key_import` for a native picker. Native drops and picker selections start the same import. `import_key` resolves a conflict by session ID and optional new basename. `generate_key` takes a basename, comment, passphrase and explicit permission for an empty passphrase. No new database tables are needed.

Verify private file creation on each target OS before enabling key writes there.
