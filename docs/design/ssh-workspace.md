# SSH workspace


## Problem


A machine may be known by an alias in one file and use a key stored elsewhere. Finding the right configuration means searching files by hand. A mistaken edit can change which settings OpenSSH uses for other machines.

## Goals / Non-goals


- **Goals:** Show where a host's settings come from, make deliberate edits, and let users find a key from a host or a host from a key. Keep personal organization independent of OpenSSH syntax. Browse files on this computer and on hosts, copy them between places, delete or rename them, and create folders. Put a public key on a server so it accepts the key.
- **Non-goals:** Showing terminal sessions inside sshoji, syncing folders, managing an agent, editing system configuration or syncing secrets.

## Proposed behavior


Given this configuration, searching for `reports` shows the alias, destination, account, source file and the key outside `~/.ssh`.

    Host reports
        HostName reports.example.org
        User analyst
        IdentityFile "~/Work Keys/reports.pem"

The user drops `quarterly.pem` from Downloads into Keys. sshoji imports the file into `~/.ssh` and leaves the download intact. The existing host still points to its original key. Only assigning the imported key to `reports` and approving the file diff changes `IdentityFile`.

The user can put `reports` in Finance, add a note and choose an icon. Reopening the app restores that context. Opening the SSH file in an editor shows only the approved SSH changes.

Choose **Hosts**, **Keys** or **Files** in the sidebar. Use the arrow keys to move through the list. **Back** and **Forward** return to earlier sections, groups and selected items. They are off while an edit is unsaved. Visited places are kept in memory until the app closes. The adjacent pane shows the selected item, so comparing machines or keys does not require opening and closing an editor. Switching sections keeps the current search, selection and draft. sshoji checks the SSH config every five seconds and shows outside changes, except while something is being edited or a dialog is open. **Reload** reads the files at once.

In **Hosts**, choose a group in the sidebar or search for an alias, destination, user, port, key path, group, description or annotation. Click a value in the inspector to change it. **Details & notes** saves local changes separately from SSH settings. **Keys** shows the hosts that reference each file. Selecting a file for discovery leaves it in place. Importing makes a private copy.

In **Files**, the left pane starts in the home folder on this computer and the right pane asks for a host. Click an arrow to look inside a folder, or double-click the folder to open it on its own. Drag the selection to the other pane, or use the copy button below it. Dropping on a folder copies into that folder. Right-click an item to copy it or its path. On this computer, **Show in Finder** is there too, named **Show in folder** on Linux. **New folder**, **Rename** and **Delete** are in the same menu and below the list. On this computer, **Move to Trash** takes the place of **Delete**. Deleting always asks first. Any change to `~/.ssh` on this computer shows a warning and waits for an answer.

## Business rules


- [Hosts](../business/ssh-workspace.md#hosts): edit the original files and keep presentation data in a separate local database.
- [Keys](../business/ssh-workspace.md#keys): resolve identity paths in both directions and separate key import from host assignment.
- [Files](../business/ssh-workspace.md#files): show two different places, copy between them, and delete, rename and create folders in each.
- [Connect](../business/ssh-workspace.md#connect): hand the session to the user's own terminal app.
- [Port forwards](../business/ssh-workspace.md#port-forwards): save them locally and run them only when switched on.

## Assumptions


- The request to put a dropped key in `~/.ssh` does not say to delete the original. Copy rather than move. Moving would need explicit deletion consent and recovery behavior.
- Groups can overlap. Restricting a machine to one group would prevent organizing by both client and environment.
- Dragging copies and never moves, so the source stays as it was. When names are taken, ask once for the whole copy: replace, keep both or skip. Replacing a folder keeps the other files inside it.
- A deletion on this computer goes to the Trash, so it can be undone. SFTP has no Trash, so a deletion on a host is permanent and the question says so. If an item here cannot go to the Trash, leave it and say why rather than deleting it.
- The local pane shows everything the user's account can read. A smaller boundary would block ordinary copies from external drives or project folders.

## Design


### Ownership


React follows the [frontend architecture](../../frontend/AGENTS.md#architecture). Use the existing Hosts and Keys sections, TanStack Table for lists and TanStack Form for edits. XState owns the transition from preview to approval, cancellation or conflict recovery. LogosDX Observer delivers events without keeping a second copy of the workflow. Keep local file operations behind Tauri commands, not a loopback HTTP service. Follow the [Rust boundaries](../../AGENTS.md#native-code). No command accepts arbitrary scripts or SQL. The only commands sshoji sends to a server itself are the two fixed ones that [install a key](#install-a-key-on-a-server). Only the file commands accept paths, because browsing needs them.

The two stores answer different questions. Neither replaces the other.

| Question | Authority | What the UI receives |
|---|---|---|
| What settings were declared? | User config and permitted includes | Blocks, ordered directives, locations and diagnostics |
| Which keys are referenced or available? | Identity directives and user-approved local files | Paths, public fingerprints where available and status |
| How did I organize this machine? | App-local SQLite | Description, icon, color, annotations, group memberships, favorites, last connection and port forwards |

### Inspect and edit hosts


The desktop calls `read_hosts()` without arguments. Rust reads `~/.ssh/config` and permitted includes under `~/.ssh`. It returns the read status, ordered blocks with source locations and declared settings, and diagnostics. The list does not receive the raw configuration. An include outside the SSH folder needs approval and stays unread. The host reader reports identity paths without opening them. The key inventory inspects exact literal references, including those outside `~/.ssh`.

[OpenSSH](https://man.openbsd.org/ssh_config) normally takes the first value it finds. Multiple `IdentityFile` directives accumulate. Preserve order, quoting, comments, source boundaries and unrecognized options. A list sort must never become file order. Expand permitted includes in place, detect cycles and report partial reads. Never run config-supplied commands, including `Match exec`, to discover settings. Label anything that cannot be resolved statically.

**New host** opens a blank inspector beside the list. Fill in the alias, connection settings, directives and identity files in the same places as for an existing host. Approving the review appends a declaration to `~/.ssh/config`.

Editing an existing host changes one `Host` block in its original file, even when several blocks use the same alias. A shared header stays together. `Host *` matches every host. Check the scope of a rule before changing it. Global settings outside a block, conditional declarations, blocks that contain `Include` and files included more than once are read-only. The inspector shows why a block is read-only.

Edit the alias and connection values in the inspector. Open an identity to see its key, or pick a replacement. Use the minus control to remove an additional directive. The inspector keeps source order and hides arbitrary arguments until you reveal them. Values like `5m` and `accept-new` stay as text.

**All Hosts** represents `Host *`, not a connection target. Right-click a writable, single-alias host or press Delete to review deletion of its declaration. Shared headers and patterns are not eligible. With several hosts selected, one review covers the hosts of one file. The next file opens for review after it. Removing a host from a group changes only local metadata.

**Save** and **Cancel** appear when a value changes. Command+S or Control+S presses Save and Escape presses Cancel. In a dialog, Command+S or Control+S confirms the edit, except when deleting, generating or importing. With two edits open, the keys act on the one that has focus. Command+N or Control+N adds a host or opens the menu for adding keys. Command+R or Control+R reloads the section. Neither acts while its button is disabled, so an open edit is safe. Tooltips show the keys. Save opens a review dialog over the draft. **Back to edit** or Escape closes the dialog without discarding changes. **Save changes** writes the reviewed diff. Cancel in the inspector restores the original values in the same pane. Reverting all changes also lets you switch hosts again.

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

The first save creates a private config if it is missing. An inaccessible or malformed file is not empty. Check the file's identity, ownership and contents before replacing it. Back up the original as a numbered copy in the host's folder, such as `~/.sshoji/backups/work/3.conf`, outside the include tree. The save confirmation shows the backup path and **Undo**.

**Undo** and **Earlier versions** put a whole file back as it was before a save. **Earlier versions** lists the last 100 saves, so undo also works after a restart. Both show the diff against the current file and need approval like any other save. The review says when the file changed after that save, because restoring also undoes those changes. If the save created the file, restoring removes it. A restore is itself a save with a backup, so it can be undone.

The interface sends a version ID, never a path. sshoji records each backup in the workspace database just before it replaces the file. It refuses a backup that is missing, is a link or can be changed by another user, and a version that would leave the configuration incomplete. Backup files are never deleted, including those of saves that have left the list.

### Organize machines


Double-click or right-click the icon beside a host alias to choose its icon and color. **Pastel**, **Bright** and **Dark** show different swatches without changing the current color. **Done** saves the choice locally. In **Details & notes**, edit the description, icon, color and groups together, then press Return or choose the check mark. The X discards the changes.

Type directly in a note to change it or in **New annotation** to add one. Return saves a note and Shift+Return adds a line. Each note saves separately. Aliases on a shared `Host` line have separate notes. Filtering by group narrows the list, but editing an SSH setting still affects every alias on the shared block.

The app name and version at the bottom of the sidebar open **About sshoji**, which shows the app icon. Use **+** beside Groups to create a group. Right-click a group to edit its color, icon or scope. Drag a host or key onto a group to add it. Both scopes start enabled. Hiding a scope preserves its memberships. Deleting the group removes memberships, not hosts or key files. Key appearance and groups follow the file path, not the fingerprint.

Shift-click to select a range in the visible list. Command-click to add or remove individual rows. Drag the selection onto a group. The bar below the list shows how many rows are selected. Right-click a selected row to connect, favorite, group, copy, change the icon of or delete the whole selection. A row outside the selection keeps its own menu. A translucent preview follows with the pointer inside its top-left corner. It stacks one card per item, up to four, and shows the count for two or more. Existing group memberships stay intact.

The workspace lives in `workspace.sqlite3` in the app data directory. Organization changes never write to SSH files. Each annotation belongs to one machine.

```mermaid
erDiagram
    MACHINE ||--o{ ANNOTATION : receives
    MACHINE ||--o| PENDING_RENAME : awaits
    MACHINE ||--o{ MEMBERSHIP : participates_in
    MACHINE ||--o{ PORT_FORWARD : is_reached_through
    SAVED_VERSION ||--o{ VERSION_LINK : remembers
    SAVED_VERSION ||--o| PENDING_RESTORE : awaits
    GROUP_NAME ||--o{ MEMBERSHIP : includes
    GROUP_NAME ||--o{ KEY_MEMBERSHIP : includes
    KEY_METADATA ||--o{ KEY_MEMBERSHIP : participates_in
```

Give each annotated or grouped machine a stable local identity independent of file position and destination. Store an optional description and icon on that identity. Number annotations within their machine. Retain the link through an in-app rename. Never infer a match from a shared destination. If the link becomes ambiguous, hold the metadata until the user reassigns it or confirms its removal. Removal deletes only what sshoji saved.

A database transaction cannot commit a file replacement. Record the pending association before a rename and reconcile it against the saved source on restart. Each saved version also remembers which machine each alias belonged to. A restore records itself the same way and, once the file holds the restored text, returns those machines to their aliases. If SQLite is unavailable, keep readable hosts visible and block changes requiring metadata reconciliation until recovery. Never report both stores saved when only one succeeded.

### Discover and assign keys


`read_keys` inspects `~/.ssh`, exact literal identity paths and locations selected through `choose_key_file` or `choose_key_folder`. A chosen file is readable for this session. A chosen folder is saved by path in the `key_folder` table and read every time until `forget_key_folder` removes it. Neither choice copies files or authorizes a scan of the parent directory. Private key contents never leave Rust. A public fingerprint can appear at several paths.

Inspect explicit, inherited, conditional and possible default identities separately. Neither a path nor a fingerprint proves that a server accepts a key. Choose a machine from Keys to change its explicit identities, or edit the host directly. Review the configuration diff before saving. Removing an identity from a host leaves the file on disk.

| Action | File effect | Host effect |
|---|---|---|
| Discover | Read approved locations only | None |
| Drop or choose a key | Validate in Rust and copy under a safe basename | None |
| Generate a pair | Use a vetted local implementation, default Ed25519 | None |
| Assign or remove a mapping | Apply the approved configuration diff | Refresh both views without deleting key files |

To assign a key stored anywhere, such as a project's `.devops` folder, choose **+** under a host's **Identity files**, then **Choose a file…**. sshoji checks the key and declares its path without copying it. File windows show hidden files and folders.

In **Keys**, choose **+** to add keys. **Generate** and **Import** put files in `~/.ssh`. **Show a key stored elsewhere…** lists one file until you quit. **Add a key folder…** saves a folder, so its keys are listed every time. Neither copies anything. Saved folders appear under **Folders** in the Keys sidebar. Click one to see only its keys, or right-click it to forget it.

You can also import private keys by dropping them on the window, which shows an outline while you drag files over it. Check each result for the original and destination paths. sshoji checks the key format, not the filename extension. It can recognize a locked OpenSSH container without unlocking it. Public keys, certificates and unsupported encrypted PEM files are not importable.

If a name is taken, choose another name. Reuse is available only for an existing private copy with identical bytes. A matching public fingerprint alone is not enough: two copies can have different passphrases.

Choose **+**, then **Generate a key pair**. Enter a file name. Spaces become dashes. Ed25519 is the default. RSA and ECDSA also support PEM as a private file format. Without passphrase protection, anyone who can read the file can use it. Turn protection on to enter and confirm a passphrase. If either the private name or its `.pub` companion already exists, choose a different name.

Use **+** under Hosts to search for assignments. Review the diff for each host. The trash button removes only the assignment. Permission repair restricts an eligible private file to its owner (`0600`).

Right-click a key to copy its path or fingerprint, assign it to hosts or choose **Move to Trash**. The Delete key opens the same question. Confirm the exact files directly in `~/.ssh`. With several keys selected, those a host uses stay and are listed. The other half of the pair stays in place. If a host uses the key, detach it first. sshoji checks assignments and the reviewed file again before moving it. Restore it from Trash if needed.

Use exclusive creation with user-only protection from the first byte. Reject unsafe links. Never overwrite a destination. Offer reuse of a verified duplicate or a different name. Clean up incomplete outputs without deleting pre-existing files. Do not expose private key bytes to the webview. Keep secrets out of SQLite, arguments, diagnostics and previews.

### Test a connection


Test the saved configuration, or the unsaved draft while a host is being edited. For a draft, Rust builds the text a save would write and reads the configuration with that text in memory, so the same checks apply and no file changes. Rust resolves the selected row against the current report and checks the selected identity. The transport verifies the server against `~/.ssh/known_hosts` before attempting public-key authentication. A successful test closes the connection without opening a shell or a file session. It does not prove shell or file access.

Keep connection planning and establishing an authenticated session separate from the action that uses it. Files reuses these checks without putting private keys or a general SSH client in the webview. Reject unsupported configuration rather than executing hooks or guessing which target to contact.

Choose a single literal alias with a configured user and one assigned private key. When the host has multiple identities, test a specific assignment from Keys. Matching `Host` patterns are case-sensitive. Reject conditional rules, because `Match exec` would run a command.

**Settings.** Honor a setting, or refuse it by name if ignoring it could change the server, user or key, run something, or weaken trust. Only the first value of a setting counts, as in OpenSSH. Refuse a setting sshoji does not know without naming it, because the text could hold anything. [`options.rs`](../../src-tauri/src/domains/connections/options.rs) holds the full lists.

| Settings | Decision | Reason |
|---|---|---|
| `AddKeysToAgent`, `IdentitiesOnly`, `IdentityAgent`, `UseKeychain` | Accept | sshoji offers only the configured key, and uses no agent or keychain. |
| `BatchMode`, `NumberOfPasswordPrompts`, `PasswordAuthentication`, `KbdInteractiveAuthentication`, `GSSAPIAuthentication`, `HostbasedAuthentication` and related settings | Accept | sshoji signs in with the key and nothing else. |
| `LocalForward`, `RemoteForward`, `DynamicForward`, `ForwardAgent`, `ForwardX11`, `Tunnel`, `RequestTTY`, `SendEnv`, `SetEnv` and related settings | Accept | sshoji opens no terminal, starts none of these forwards and sends no variables. |
| `ControlMaster`, `ControlPath`, `ControlPersist`, `Compression`, `ConnectTimeout`, `ConnectionAttempts`, `ServerAliveInterval`, `TCPKeepAlive`, `IPQoS` and related settings | Accept | They tune a connection. sshoji always opens its own, with its own limits. |
| `LogLevel`, `VisualHostKey`, `FingerprintHash`, `IgnoreUnknown`, `Tag`, `CanonicalDomains` and related settings | Accept | They change messages, or matter only with a setting that is refused. |
| `UpdateHostKeys` | Accept | sshoji never learns keys from a server. |
| `AddressFamily`, `HashKnownHosts` | Honor | They limit the addresses to try, and hash the names sshoji writes to `known_hosts`. |
| `StrictHostKeyChecking` | Accept `yes` and `ask` | Other values trust a new or changed key without asking. |
| `PubkeyAuthentication`, `PreferredAuthentications` | Accept if they allow public keys | Otherwise the user turned off the only method sshoji has. |
| `CanonicalizeHostname`, `CheckHostIP`, `VerifyHostKeyDNS`, `PermitLocalCommand`, `NoHostAuthenticationForLocalhost`, `NoHostAuthenticationForProxyCommand` | Accept `no` | Other values change the server or how it is trusted, or run a command. |
| `KnownHostsCommand`, `RevokedHostKeys`, `PKCS11Provider`, `RemoteCommand` | Accept `none` | Other values run something, load a library or hold trust rules sshoji does not read. |
| `ProxyCommand`, `LocalCommand`, `SecurityKeyProvider` | Refuse | They run a command or load a library. |
| `UserKnownHostsFile`, `GlobalKnownHostsFile`, `HostKeyAlias`, `CertificateFile` | Refuse | They change where trust or the identity comes from. |
| `Ciphers`, `MACs`, `KexAlgorithms`, `HostKeyAlgorithms`, `PubkeyAcceptedAlgorithms`, `CASignatureAlgorithms`, `RequiredRSASize`, `RekeyLimit` | Refuse | They limit the encryption to use, and sshoji does not apply them. |
| `BindAddress`, `BindInterface`, `RefuseConnection` | Refuse | They change how, or whether, to reach the server. |

**Jump servers.** Connect through each server in `ProxyJump`, in order. Plan every server before opening a connection. Each one uses its own settings, user and key, and passes the same server key check. A jump written as `user@host:port` keeps that user and port, and takes the rest from the blocks that match its name. If no key can be determined for it, say which jump server lacks one. As in OpenSSH, only the first server in the list can use a `ProxyJump` of its own. Refuse a route that reaches the same server twice. Review an unknown jump server under its own address.

**Protected keys.** Ask for the passphrase in a dialog. Check it against the key file before connecting. Keep a correct one in Rust memory until sshoji quits, so Files and later tests do not ask again. Never store, log or return it, and wipe it from memory on quit. Accept a passphrase only for a key that a connection asked for, so the webview cannot name other files. After a wrong one, say so and ask again. A route with several protected keys asks for them one after another.

When `known_hosts` has no entry for the server, stop before authentication and show its address, key type and SHA-256 fingerprint. **Trust server** appends that key to `known_hosts` and tests again. Rust remembers the last key each address presented and accepts only that one, so the webview cannot supply a key. Read `known_hosts` again before writing. Never add a key without asking. Ask the server for a key type already saved for it, so a server with several keys is not reported as changed. Also refuse when a name pattern could apply, because the SSH library does not evaluate patterns.

When `known_hosts` holds another key for the address, stop before authentication. Show the address, key type, saved fingerprints and new fingerprint. Warn that someone may be intercepting the connection, and say to check with the owner of the server. **Replace key** removes the saved keys of the same type for that address, or all of its keys if none has that type, and adds the new key. Rust accepts only the key it showed. A line that names several servers loses only this address. Hashed names are matched, and the new entry is hashed if the old one was. Every other line keeps its exact bytes. Write the new file beside the old one, keep its permissions and swap it in. Refuse if the file changed after the review, or if it has a `@revoked` or `@cert-authority` line.

A test allows ten seconds for each server on the way. Trust must match the exact destination, including a nonstandard port. Unsafe configuration files, trust markers and key files that others can read stop the test before authentication.

### Install a key on a server


Start from a key and choose a host, or from a host and choose a key. Signing in follows the same rules as a connection test, including jump servers, and asks the same questions about a new or changed server key and a protected private key. sshoji then lists the users of the server and the user picks one. The review shows the server, user, file, key type, fingerprint, comment and whether sudo is used. Nothing is written before the user confirms it.

Run fixed scripts over the session. SFTP cannot list users, tell whether sudo works or act as another user. The first script reads the account data and asks `sudo -n` whether it works without a password. The second runs once to check and once more to install, and repeats every check before it writes. The key goes to standard input and the user and home folder are quoted arguments. The webview sends an identifier and a user name from the list, never a path, key text or command.

| Signed in as | The key can go to | How |
|---|---|---|
| Any user | That user | Directly, never through sudo |
| root | Every user | Root becomes that user first |
| A user with passwordless sudo | Every user | Sudo, then root becomes that user |
| Anyone else | No other user | The others are listed but cannot be chosen |

Write as the user who receives the key, not as root. That user controls their home folder, so a link there could make root write to another file. Running as the user gives such a link no more power than the user already has. It also gives new files the right owner. sshoji still refuses a `.ssh` folder or `authorized_keys` that is a link, has another owner or can be changed by others.

Add one line and keep the rest of the file byte for byte. If the last line has no line ending, add it first. Write a copy in the same folder and rename it over the original, so an interrupted install never leaves half a file. The copy keeps the original mode, so a read-only file stays read-only. The same key under another comment or with options counts as installed, and nothing changes. The server compares the keys, so the content of the file never reaches this computer.

Accounts without a login shell are hidden until the user asks for them. They stay available because some servers use them for file transfer only.

sshoji writes to `~/.ssh/authorized_keys`, the OpenSSH default. A server set to read keys from another place ignores that file. Test the connection with the new key to find out.

sshoji does not remove keys from servers.

### Ping a host


Open one TCP connection to the effective destination and port, then close it. Allow three seconds, including the name lookup. This needs no key, user or known server, so it works where a test cannot. It shows that something answers on the port, not that it is the right server. A host behind `ProxyJump` or `ProxyCommand` cannot be pinged directly, so say that instead of reporting it as down.

### Connect in a terminal


Connect runs `ssh <alias>` in the user's terminal app, so the user's own SSH setup handles jump hosts, agents and passphrases. Write a private script that deletes itself before it starts `ssh`, and open it with the chosen app. On macOS the apps are Warp, iTerm and Terminal. Only Terminal and iTerm accept `ssh://` links, but all three run an executable script.

On Linux, Settings lists the supported terminals found in `PATH`. **System default** runs `x-terminal-emulator`, the program Debian and Ubuntu point at the chosen terminal, and is listed only where that program exists. sshoji starts the program directly with the script's path as an argument, never through a shell. A Linux terminal closes when its command ends, so the script waits for Enter when `ssh` exits with 255 and the reason stays readable.

Start every other program through `src-tauri/src/clients/program.rs`. An AppImage points variables such as `LD_LIBRARY_PATH` at its own files, and the helper removes them so they do not break system programs. It also starts them in the folder the user opened the AppImage from, not in the bundle.

sshoji does not follow the session. It records when Connect was last used, for sorting.

Terminal, sort, appearance and language choices live in the single row of the `settings` table. While that row is missing, the app opens Settings as a welcome; closing it saves the row. Without a chosen language, the interface follows the system and falls back to English. Rust applies the appearance to the whole app at launch and after each change, so the title bar matches. **System** follows the operating system. The table limits the terminal to known names, and SQLite cannot change that check. When a release adds a terminal, rebuild the table in the upgrade transaction and keep the row.

### Forward ports


Run the system `ssh` for each forward rather than the connection used for tests. A forward then works for every host the user can reach from a terminal, including those with proxies. This runs the hooks and proxy commands in the user's configuration, as `ssh` in a terminal would. Never prompt: an unknown server or a locked key fails with a reason.

Listen on `127.0.0.1` only, unless the user opens the forward to the network. Then listen on `0.0.0.0` as well as `127.0.0.1`, because macOS lets both be taken by different apps and local apps could otherwise reach the wrong one. Linux refuses that pair, so listen on `0.0.0.0` alone there. `ssh` runs its `LocalCommand` once the port is listening, so that marks the forward as running. Probing the port instead could take it from `ssh`. If the host's configuration has its own forwards, `ssh` tries to start them too. Ignore their failures and judge only the saved port, or a second forward to that host could never start. Stop a forward when its host leaves the configuration, and stop all of them when sshoji quits. Tie each `ssh` to a pipe that sshoji holds, so it also ends when sshoji crashes or is killed and never keeps a port nobody can free. Removing a host keeps its saved forwards with its other unlinked details, where they can be deleted to free the port.

Test a forward with a separate `ssh -W`, which asks the server to open one connection to the target and needs no port on this computer. Connecting to the forwarded port proves nothing, because `ssh` accepts it before the server tries the target. Only the debug output of `ssh` says whether the target answered, so read it for that and never store, log or return it.

Marking a favorite is its own action. Saving a forward turns it off, and a star must not.

Saving forwards as `LocalForward` lines was rejected. Every connection to the host would then start all of them, and a second connection would find the ports taken.

### Browse and copy files


Use SFTP rather than running `ls` on the host. It returns the same facts, does not depend on the remote shell and is not confused by unusual file names. Connecting follows the same rules as a connection test, so a host with unsupported configuration cannot be browsed either. If several keys are assigned, the user picks one.

The webview gets an identifier for each open place, never a session or a key. A command can list a folder, show an item of this computer in its folder, copy items between two open places, delete or rename items, create a folder, cancel a copy or deletion, or close a place. No command edits the contents of a file.

To delete, rename or create, the webview sends the folder and the name of each item, never one free path. Rust refuses a name with a separator, `.` and `..`, and refuses to delete or rename the home folder or any folder that contains it. It also asks for the confirmation itself: a request without one changes nothing.

Copies between two hosts pass through this computer, because the hosts may not be able to reach or trust each other. Write each file under a temporary name and rename it when complete, so a cancelled or failed copy never leaves half a file under the real name. Run one copy at a time. Items finished before a cancellation stay.

A deletion or a rename does not start while a copy or another change uses the same place. A new folder can be created during a copy, because it cannot disturb one.

To delete a folder on a host, list everything in it first, then remove the contents before the folder. A link is removed as a link and never opened. Before removing the items of a folder, check that the folder is still in its place, so one swapped for a link does not lead the deletion elsewhere. An item the host refuses to delete does not stop the rest, and the result names what is still there. A selected item that is already gone, here or on a host, counts as nothing left to do.

A rename stays in the same folder and never replaces an item. SFTP version 3 leaves that choice to the server, so look for the new name first. On a server that replaces, an item created between the two steps can still be lost.

On Linux, use GLib to move items to the Trash. The app already loads it through GTK, and it knows the Trash of each drive.

### Fit the interface to the system


`frontend/src/core/platform.ts` is the only place the interface asks which system it runs on. Text, shortcuts, the list of SSH directives and startup code read it, so components need no checks of their own. macOS draws the window buttons over the page, so the sidebar leaves room for them. Linux keeps its own title bar and needs no room.

### Open and install


The terminal command opens the window, returns the prompt and takes no arguments. Only one copy runs, because two would compete for the same database and forwards.

| System | How the command works | How a second start finds the open window |
|---|---|---|
| macOS | A small script inside the app runs `open` on the app that contains it. Homebrew links the script. Other users link it once by hand. | macOS keeps one copy per app and sends a reopen event. |
| Linux | The packages install the program itself on `PATH`. Started from a terminal, it runs a detached copy of itself and exits. | The single-instance plugin asks the running copy over D-Bus. |

Without a display, the Linux program stays attached so the terminal shows the error. On Wayland, the desktop may show a notice instead of raising the window.

Ship one universal `.dmg` for macOS, and a `.deb`, `.rpm` and AppImage for x86_64 and arm64 Linux. Build the Linux packages on Ubuntu 22.04, because a program needs at least the glibc it was built with. Depend on the system's web view and OpenSSH client rather than bundling OpenSSH.

The macOS app uses the hardened runtime with no entitlements. It opens terminals and files through `open`, so it needs no permission to control other apps. macOS asks once before the app or its `ssh` reaches a local network, and the prompt says why.

The version lives only in `src-tauri/Cargo.toml`. A version tag builds every package and creates a draft release. Signing uses values from the environment. Without them the build still works and the file name says `unsigned`. The [release guide](../release.md) has the steps.


## Alternatives and tradeoffs


| Approach | Benefits | Costs or risks |
|---|---|---|
| Preserve source files and apply targeted edits | Works with external editors and the existing CLI | Requires source tracking, conflict checks and a conservative editor |
| Import everything into SQLite and regenerate config | Simple queries and edits | Can lose comments, change precedence or overwrite external work |
| Use only an app-managed include | Isolates new declarations | Existing blocks still need editing and include position changes precedence |
| Delegate inspection to `ssh -G` | Reports resolved options for a known alias | Cannot enumerate source blocks or safely assume `Match exec` is inert |

Choose targeted edits. The [OpenSSH configuration rules](https://man.openbsd.org/ssh_config#Host) make source order meaningful. The extra parsing work is preferable to silently changing the user's connections. Register each native action in the [desktop entry point](../../src-tauri/src/apps/desktop/mod.rs).

## Open decisions


Use `choose_key_import` for a native picker. On Linux, open the GTK dialog directly, because a desktop portal may be missing. Native drops and picker selections start the same import. `import_key` resolves a conflict by session ID and optional new basename. `generate_key` takes a basename, algorithm, format, comment, passphrase and permission for an empty passphrase.

Key writes work on macOS and Linux. Verify private file creation on any other OS before enabling them there.
