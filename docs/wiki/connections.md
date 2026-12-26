---
type: Domain
description: Test SSH public-key authentication for a saved or edited host without opening a shell.
tags: [ssh, hosts, keys]
---

# Connections


## What it does

**Test connection** checks whether a known server accepts a configured key for the configured user. While a host has unsaved edits, **Test unsaved changes** replaces it and tests the configuration a save would produce, without writing it. Success closes the session without opening a channel. It does not prove shell or file access.

[Files](files.md) uses the same checks and authentication to open a host, then keeps the session.

## How it works

Rust verifies the server key before it attempts public-key authentication.

```mermaid
flowchart TD
    %% source: docs/design/ssh-workspace.md
    %% source: src-tauri/src/domains/connections/use_cases/test_connection.rs
    %% source: src-tauri/src/domains/connections/planner.rs
    %% source: src-tauri/src/domains/connections/transport.rs
    %% source: src-tauri/src/domains/connections/known_hosts.rs
    A["read::execute reads the saved configuration"] --> B{"Can planner::plan resolve the host and key?"}
    B -->|No| C["Return the reason without connecting"]
    B -->|Yes| D["transport::authenticated_session checks local files and starts SSH"]
    D --> E{"Does the server key match known_hosts?"}
    E -->|"Not listed"| F["Return UnknownHost. trust_server can add the key, then test again"]
    E -->|"Another key"| J["Return ChangedHostKey without authenticating"]
    E -->|Yes| G["userauth_pubkey_memory tries the configured key"]
    G -->|Accepted| H["Drop the session and return Success"]
    G -->|Rejected| I["Return Authentication"]
```

The button stays disabled while the request runs. Its icon and tooltip report the outcome. Changing the report revision, host row, identity or draft clears the result and prevents a late reply from appearing on the new selection. The button appears in the inspector of an editable host with a single literal alias. It also appears under a private key, beside each host with a single literal alias, including read-only hosts.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/connections/`](../../frontend/src/app/connections) | Test button, request state and English and Spanish messages. A passed check returns to its normal icon after a few seconds; a failure stays until the next check. Files shows the same messages when a host cannot be opened. |
| [`src-tauri/src/domains/connections/use_cases/test_connection.rs`](../../src-tauri/src/domains/connections/use_cases/test_connection.rs) | Read the current or drafted host report and return the test outcome. |
| [`src-tauri/src/domains/connections/planner.rs`](../../src-tauri/src/domains/connections/planner.rs) | Resolve inherited settings and check the selected identity. |
| [`src-tauri/src/domains/connections/transport.rs`](../../src-tauri/src/domains/connections/transport.rs) | Check file permissions, enforce the network deadline and authenticate. |
| [`src-tauri/src/domains/connections/known_hosts.rs`](../../src-tauri/src/domains/connections/known_hosts.rs) | Read `known_hosts`, compare a server key and add a trusted one. |
| [`src-tauri/src/domains/connections/use_cases/trust_server.rs`](../../src-tauri/src/domains/connections/use_cases/trust_server.rs) | Remember the keys servers presented and trust only those. |
| [`frontend/tests/connections.test.tsx`](../../frontend/tests/connections.test.tsx) | Cover selection changes, retries and refusal messages. |
| [`src-tauri/src/domains/connections/loopback_tests.rs`](../../src-tauri/src/domains/connections/loopback_tests.rs) | Exercise authentication and unknown server keys against a local SSH server. |

## Constraints

- The report must be current, ready, trusted and free of diagnostics. Select a single literal alias. A `Match` block or conditional block anywhere in the report prevents testing.
- The first applicable `HostName`, `User` and `Port` values win in source order. The host defaults to the alias and the port to `22`. `User` is required. In the blocks that apply to the alias, the only additional directives allowed are `ServerAliveInterval` and `ServerAliveCountMax`. The test runs no hooks, commands or forwarding.
- Without an explicit selection, exactly one `IdentityFile` must apply. A selected path must resolve to an assigned key. The test never prompts for credentials or tries another key.
- The test requires an unlocked private key with restrictive file permissions. SSHUI cannot test passphrase-protected keys.
- The server key must be in `~/.ssh/known_hosts`. A nonstandard port requires a `[host]:port` entry. If the server is not listed, the user can review the key it presented and add it. A different saved key is never replaced, and a server is not offered when the file has a name pattern that might cover it. The test refuses every host if `known_hosts` contains an `@` marker line or is a link, or if other users can write to it or to `~/.ssh`. DNS, TCP connection, SSH handshake and authentication share a 10-second deadline, which ends once authentication succeeds.

## Coupling

[Files](files.md) calls `planner::plan` and `transport::authenticated_session`, then sets its own limit for each file request. A change to the checks, the deadline or `Outcome` affects both features.

[Hosts](hosts.md) owns the report, matching rules and identity path resolution. [Keys](keys.md) supplies the private-key loader and classifier. [Desktop](desktop.md) exposes `test_connection` with `revision`, `row` and an optional `path`, and `test_host_draft` with the editor session. `preview::draft` in [`src-tauri/src/domains/hosts/use_cases/preview.rs`](../../src-tauri/src/domains/hosts/use_cases/preview.rs) builds the drafted report. Keep `Outcome` in [`src-tauri/src/domains/connections/mod.rs`](../../src-tauri/src/domains/connections/mod.rs) aligned with the frontend result labels and icons. For unsupported directives, Rust returns only a recognized name, never its value.
