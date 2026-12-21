---
type: Domain
description: Inspect SSH declarations in source order and review changes to a Host block before writing its file.
tags: [ssh, hosts, configuration]
---

# Hosts

## What it does

Hosts shows where SSH settings come from and lets users change the declaration that owns them. A row represents a section of the configuration, not the settings OpenSSH would ultimately use for a connection. For example, `Host work staging` gives `work` and `staging` separate group memberships and notes, but editing `User` changes the shared declaration. `Host *` is an editable rule, not a machine.

## How it works

**Save opens a review. Only approval of the current preview can replace the source file.**

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md
    %% source: frontend/src/app/hosts/edit/machine.ts
    %% source: src-tauri/src/domains/hosts/use_cases/preview.rs
    %% source: src-tauri/src/domains/hosts/use_cases/save.rs
    %% source: src-tauri/src/domains/hosts/repositories/config/write/unix.rs
    accTitle: Host edit review and replacement
    accDescr: The editor retains the draft on rejection. Approval sends a preview ID, and Rust checks the sources again before replacing the selected file.
    Draft["Editor draft"] --> Preview{"preview_host_block"}
    Preview -->|Rejected| Keep["Keep draft in editor"]
    Preview -->|Valid| Review["Review file diff"]
    Review -->|Back to edit| Keep
    Review -->|Approve| Save{"save_host(id)"}
    Save -->|Stale or blocked| Keep
    Save -->|Checks pass| Write{"write::replace"}
    Write -->|Failed| Keep
    Write -->|Saved| Result["Return fresh HostReport<br/>and backup path if any"]
```

`read_hosts` starts at `~/.ssh/config` and expands permitted `Include` entries in place. The report keeps the source file, line and enclosing conditions for declarations. The inspector shows declared values in order. It does not execute commands or expose command arguments in the list. Diagnostics leave readable rows visible even when editing is unsafe.

The editor identifies an existing block by its row in the original report and the report revision. Sorting, searching or filtering by group does not change that target. A new host has no row and appends to the main config. The common fields use the first `HostName`, `User` and `Port` and keep `IdentityFile` entries in order.

**All directives** and **Block text** share a draft. `read_host_block` supplies the selected section rather than the entire file. Applying the dialog updates the editor, not the disk. Rust patches common fields or validates the edited block, preserving unrelated text. Review shows the file and changed lines. Earlier declarations listed alongside the diff indicate possible overlap, not a prediction of which setting wins.

Rust keeps the proposed file contents behind a single-use preview ID. Starting another preview invalidates the previous one. If the source changes, the editor keeps the draft for another review. Reload can follow a moved declaration only when the alias list identifies a unique writable match in the original file.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/hosts/list/`](../../frontend/src/app/hosts/list) | Display declarations, join organization data by alias and capture the original edit target. |
| [`frontend/src/app/hosts/edit/`](../../frontend/src/app/hosts/edit) | Validate fields, manage the draft and handle review, save and conflict recovery. |
| [`frontend/src/app/hosts/directives/`](../../frontend/src/app/hosts/directives) | Keep directive controls and block text in sync, including repeated options and comments. |
| [`frontend/src/app/hosts/api.ts`](../../frontend/src/app/hosts/api.ts) | Invoke desktop commands and resolve stale sessions against a new report. |
| [`src-tauri/src/domains/hosts/use_cases/read.rs`](../../src-tauri/src/domains/hosts/use_cases/read.rs) | Expand includes, record diagnostics and compute revision and edit restrictions. |
| [`src-tauri/src/domains/hosts/use_cases/patch.rs`](../../src-tauri/src/domains/hosts/use_cases/patch.rs) | Patch common settings or append a declaration. |
| [`src-tauri/src/domains/hosts/use_cases/block.rs`](../../src-tauri/src/domains/hosts/use_cases/block.rs) | Select, validate and compare block text. |
| [`src-tauri/src/domains/hosts/use_cases/preview.rs`](../../src-tauri/src/domains/hosts/use_cases/preview.rs) | Resolve the target and retain the reviewed replacement. |
| [`src-tauri/src/domains/hosts/use_cases/save.rs`](../../src-tauri/src/domains/hosts/use_cases/save.rs) | Recheck inputs and coordinate file replacement with alias changes. |
| [`src-tauri/src/domains/hosts/repositories/config/`](../../src-tauri/src/domains/hosts/repositories/config) | Enforce filesystem protections, back up originals and install staged files. |
| [`src-tauri/src/domains/hosts/tests.rs`](../../src-tauri/src/domains/hosts/tests.rs) | Exercise source order, redaction, include boundaries and incomplete reads. |
| [`src-tauri/src/domains/hosts/edit_tests.rs`](../../src-tauri/src/domains/hosts/edit_tests.rs) | Exercise approval, stale sources, creation and included-file edits. |
| [`frontend/tests/hosts.test.tsx`](../../frontend/tests/hosts.test.tsx) | Cover selection, filtering, diagnostics and inspector edits. |
| [`frontend/tests/host-editor.test.tsx`](../../frontend/tests/host-editor.test.tsx) | Cover draft retention, identity order and approval. |
| [`frontend/tests/directives.test.tsx`](../../frontend/tests/directives.test.tsx) | Cover field and text round trips, spacing and repeated options. |

## Constraints

- Writes require macOS or Linux and a complete read. A missing main config can become a private file on first approval. An unreadable or malformed config cannot serve as an empty starting point.
- Global and conditional sections are read-only. Repeated include targets and blocks spanning files can make a change ambiguous. Block text cannot introduce another section or an `Include`.
- A change to another included file can invalidate the review. The writer also checks the target's identity, contents and permissions. For an existing file it keeps a private copy under `~/.sshui/backups/`, outside the include tree, before atomic replacement.

## Coupling

- [Desktop](desktop.md) exposes the commands in [`src-tauri/src/apps/desktop/commands/hosts.rs`](../../src-tauri/src/apps/desktop/commands/hosts.rs). Keep [`frontend/src/app/hosts/types.ts`](../../frontend/src/app/hosts/types.ts) aligned with [`src-tauri/src/domains/hosts/types.rs`](../../src-tauri/src/domains/hosts/types.rs). Save accepts an ID, not a path or replacement text.
- [Workspace](workspace.md) owns alias metadata. Hosts remain visible if organization data is unavailable, but saving requires workspace coordination. A rename records the intended association before replacement. `workspacePending` means the file was saved but the association still needs reconciliation.
- [Keys](keys.md) uses the host report for identity references and opens the same host editor for assignment. Importing a key alone does not change a declaration.
