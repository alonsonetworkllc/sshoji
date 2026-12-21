---
type: Domain
description: Find local SSH keys, import private copies or generate Ed25519 pairs on macOS, and review which hosts reference each path.
tags: [ssh, keys, hosts]
---

# Keys

## What it does

Keys shows where an SSH identity lives and which configuration blocks reference it. Use discovery to inspect a file in place, import to copy a private key into `~/.ssh`, or Generate to create an Ed25519 pair on macOS. Assignment changes a host’s `IdentityFile` settings. Neither import nor generation assigns a key. Removing a mapping leaves the file on disk.

## How it works

### Find keys and references

`read_keys` builds an inventory against a host report and returns its revision. Rust checks declared identities and individually selected files before walking `~/.ssh` and selected folders. File and folder selections last for the session. Selecting a file never grants access to its siblings.

The inventory groups files by path, not fingerprint. Two files with the same public key can have different passphrases. A missing or unreadable declared file still has a row. A relative path, parent traversal, wildcard, token or variable expression stays an unresolved reference rather than triggering a search. A literal file and an unresolved expression can share a display label.

### Read a mapping

Each link records the host report row, alias, origin and declared value. The mapper checks `Host` patterns against concrete aliases, including `*`, `?` and negated exclusions. A link describes configuration, not proof that SSH offered a key or a server accepted it.

| Origin | What the link means |
|---|---|
| Explicit | The block declares the identity directly. Global declarations appear under `*`. |
| Inherited | Another unconditional block applies to this alias and declares the identity. |
| Conditional | The declaration depends on conditions. The mapper does not evaluate them at connection time. |
| Default | The inventory contains a standard identity path and no applicable unconditional block declares an identity. `IdentityFile none` suppresses these suggestions without creating a file row. |

Assignment appends a literal path for an available or locked public or private key. The picker excludes read-only blocks and hosts with an explicit link to that entry. Removal takes one matching declared value from the selected `Host` block. Both actions open the host editor for diff review and approval, preserving other identities.

### Import a private copy

On macOS, drop files onto the window or use the import picker in Keys. Rust classifies each file by content. It accepts recognized private keys with a public fingerprint, including locked OpenSSH containers it can inspect without unlocking. Public keys, certificates and unsupported encrypted PEM files cannot be imported.

| Destination in `~/.ssh` | Result and next action |
|---|---|
| Safe, unused basename | Create a private copy with the original bytes. The results tray shows the source and destination and refreshes inventory. |
| Invalid or reserved basename | Choose another name for the copy. An `unsafe` result allows renaming only when it includes a retry ID. |
| Name taken without a verified, protected duplicate | Choose another name. This includes unreadable regular files and identical copies with insufficient protection. SSHUI never overwrites the destination. |
| Protected, byte-for-byte duplicate | Choose another name or explicitly reuse the existing copy. A matching fingerprint alone does not qualify. |

The webview sends a one-use ID and an optional replacement name, not a source path. Each ID expires after ten minutes. If the replacement name is invalid or taken, Rust can issue a fresh ID for another attempt. Unsafe files get no retry ID.

Rust checks the source file identity and content digest again and rechecks the destination before reuse. A changed source requires a fresh selection.

### Generate an Ed25519 pair

On macOS, choose **Generate** in Keys and enter a filename and an optional public comment. Confirm the passphrase or explicitly choose an unencrypted private key. Switching protection modes clears both password fields. The form sends the passphrase to `generate_key` but keeps the confirmation local.

Rust creates an OpenSSH private key at `~/.ssh/<name>` and its public companion at `~/.ssh/<name>.pub`. It encrypts the private key when a passphrase is present. If either name is taken, choose another name. The writer uses exclusive creation and rolls back incomplete output without replacing existing files. Unlike import, generation never offers reuse.

On success the form resets, shows both paths and the SHA-256 public fingerprint, and refreshes the inventory. A failed submission leaves the form open for correction. Cancel clears the form when no submission is pending.

## Where it lives

| Path | Responsibility |
|---|---|
| [`src-tauri/src/domains/keys/probe.rs`](../../src-tauri/src/domains/keys/probe.rs) | Open files without following links, classify key material and report public metadata and access status. |
| [`src-tauri/src/domains/keys/use_cases/inventory.rs`](../../src-tauri/src/domains/keys/use_cases/inventory.rs) | Resolve declarations, bound directory scans and retain unresolved references. |
| [`src-tauri/src/domains/keys/use_cases/inventory/mappings.rs`](../../src-tauri/src/domains/keys/use_cases/inventory/mappings.rs) | Match aliases and attach links by origin. |
| [`src-tauri/src/domains/keys/use_cases/import.rs`](../../src-tauri/src/domains/keys/use_cases/import.rs) | Select the native importer or return `unavailable` on unsupported platforms. |
| [`src-tauri/src/domains/keys/use_cases/import/native.rs`](../../src-tauri/src/domains/keys/use_cases/import/native.rs) | Validate sources and shared destination names, issue conflict grants and request protected copies. |
| [`src-tauri/src/domains/keys/use_cases/generate.rs`](../../src-tauri/src/domains/keys/use_cases/generate.rs) | Validate generation inputs, create the pair and return public metadata. |
| [`frontend/src/app/keys/rules.ts`](../../frontend/src/app/keys/rules.ts) | Check basenames in the import and generation forms. |
| [`frontend/src/app/keys/generate/`](../../frontend/src/app/keys/generate) | Confirm protection choices, submit generation and display the result. |
| [`frontend/src/app/keys/api.ts`](../../frontend/src/app/keys/api.ts) | Call desktop commands and subscribe to import results. |
| [`frontend/src/app/keys/list/`](../../frontend/src/app/keys/list) | Display searchable paths and links and open host drafts. |
| [`frontend/src/app/keys/import/`](../../frontend/src/app/keys/import) | Show per-file results and resolve individual conflicts. |
| [`src-tauri/src/domains/keys/probe/tests.rs`](../../src-tauri/src/domains/keys/probe/tests.rs) | Check metadata, file limits and linked paths. |
| [`src-tauri/src/domains/keys/use_cases/inventory/tests.rs`](../../src-tauri/src/domains/keys/use_cases/inventory/tests.rs) | Check discovery scope, mapping origins and scan bounds. |
| [`src-tauri/src/domains/keys/use_cases/import/tests.rs`](../../src-tauri/src/domains/keys/use_cases/import/tests.rs) | Check accepted formats, exact copies, reuse and stale grants. |
| [`src-tauri/src/domains/keys/use_cases/generate/tests.rs`](../../src-tauri/src/domains/keys/use_cases/generate/tests.rs) | Check encrypted round trips, inventory recognition, empty-passphrase consent and collision rollback. |
| [`frontend/tests/keys.test.tsx`](../../frontend/tests/keys.test.tsx) | Exercise generation, search, mapping review and edit guards. |

## Constraints

- Import and generation reject reserved SSH filenames. Generation limits names to 251 ASCII bytes to leave room for `.pub`. Rust rejects comments over 1,024 bytes or containing control characters.
- Private key bytes stay in Rust. The probe limits files to 256 KiB and checks private file protection before reporting availability.
- A scan has a budget of 4,096 entries and a depth limit of 16. Host diagnostics, inaccessible trees or exhausted scan or mapping budgets can mark the inventory `partial`. Missing links in a partial result do not establish that a key is unused.
- Mapping edits require matching inventory and report revisions and no other active edit or picker. A stale row number could otherwise select a different block.

## Coupling

- [`docs/wiki/hosts.md`](hosts.md) owns the host report, draft, review and save contracts. Import and generation share [`src-tauri/src/domains/hosts/repositories/config/write/unix/private.rs`](../../src-tauri/src/domains/hosts/repositories/config/write/unix/private.rs) for protected file creation and duplicate checks.
- [`docs/wiki/workspace.md`](workspace.md) coordinates shared edits and refreshes. An import can refresh keys without replacing an open host draft. A host save requires fresh mappings. [`frontend/tests/workspace.test.tsx`](../../frontend/tests/workspace.test.tsx) covers cross-view refresh, drop results and conflict resolution during edits.
- [`docs/wiki/desktop.md`](desktop.md) owns the native picker, window drops and generation command in [`src-tauri/src/apps/desktop/commands/keys.rs`](../../src-tauri/src/apps/desktop/commands/keys.rs). The command wraps the passphrase in `Zeroizing` before dispatching the work. Keep `GeneratedPair` in [`frontend/src/app/keys/api.ts`](../../frontend/src/app/keys/api.ts) aligned with the native generation result and inventory and import events aligned with [`frontend/src/app/keys/types.ts`](../../frontend/src/app/keys/types.ts).
