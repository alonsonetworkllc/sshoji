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
    %% source: src-tauri/src/domains/connections/use_cases/unlock_key.rs
    A["read::execute reads the saved configuration"] --> B{"Can planner::plan resolve every server and its key?"}
    B -->|No| C["Return the reason without connecting"]
    B -->|Yes| K{"Can every key be read?"}
    K -->|"Needs a passphrase"| L["Return LockedIdentity. unlock_key can store the passphrase, then test again"]
    K -->|Yes| D["transport::authenticated_session starts SSH with the first server"]
    D --> E{"Does the server key match known_hosts?"}
    E -->|"Not listed"| F["Return UnknownHost. trust_server can add the key, then test again"]
    E -->|"Another key"| J["Return ChangedHostKey. replace_server_key can replace the saved key, then test again"]
    E -->|Yes| G["userauth_pubkey_memory tries the configured key"]
    G -->|"Accepted by a jump server"| M["Open a connection to the next server through it"]
    M --> E
    G -->|"Accepted by the host"| H["Drop the session and return Success"]
    G -->|Rejected| I["Return Authentication"]
```

The button stays disabled while the request runs. Its icon and tooltip report the outcome. Changing the report revision, host row, identity or draft clears the result and prevents a late reply from appearing on the new selection. The button appears in the inspector of an editable host with a single literal alias. It also appears under a private key, beside each host with a single literal alias, including read-only hosts.

## Where it lives

| Path | Responsibility |
|---|---|
| [`frontend/src/app/connections/`](../../frontend/src/app/connections) | Test button, request state and English and Spanish messages. A passed check returns to its normal icon after a few seconds; a failure stays until the next check. Files shows the same messages when a host cannot be opened. |
| [`src-tauri/src/domains/connections/use_cases/test_connection.rs`](../../src-tauri/src/domains/connections/use_cases/test_connection.rs) | Read the current or drafted host report and return the test outcome. |
| [`src-tauri/src/domains/connections/planner.rs`](../../src-tauri/src/domains/connections/planner.rs) | Resolve inherited settings, jump servers and the identity of each server. |
| [`src-tauri/src/domains/connections/options.rs`](../../src-tauri/src/domains/connections/options.rs) | Decide which settings to accept and which to refuse by name. The [design](../design/ssh-workspace.md#test-a-connection) gives the reasons. |
| [`src-tauri/src/domains/connections/transport.rs`](../../src-tauri/src/domains/connections/transport.rs) | Check file permissions, enforce the network deadline and authenticate with each server. |
| [`src-tauri/src/domains/connections/transport/tunnel.rs`](../../src-tauri/src/domains/connections/transport/tunnel.rs) | Carry the connection to the next server through a jump server. |
| [`src-tauri/src/domains/connections/known_hosts.rs`](../../src-tauri/src/domains/connections/known_hosts.rs) | Compare a server key with `known_hosts`, add a trusted one and replace a changed one. [`known_hosts/file.rs`](../../src-tauri/src/domains/connections/known_hosts/file.rs) reads and writes the file. |
| [`src-tauri/src/domains/connections/use_cases/trust_server.rs`](../../src-tauri/src/domains/connections/use_cases/trust_server.rs) | Remember the keys servers presented and trust only those. |
| [`src-tauri/src/domains/connections/use_cases/replace_server_key.rs`](../../src-tauri/src/domains/connections/use_cases/replace_server_key.rs) | Replace a changed server key after its review. |
| [`src-tauri/src/domains/connections/use_cases/unlock_key.rs`](../../src-tauri/src/domains/connections/use_cases/unlock_key.rs) | Check a passphrase and keep it in memory. [`keys/probe/unlock.rs`](../../src-tauri/src/domains/keys/probe/unlock.rs) decrypts the key. |
| [`frontend/tests/connections.test.tsx`](../../frontend/tests/connections.test.tsx) | Cover selection changes, retries, refusal messages and the trust, replacement and passphrase dialogs. |
| [`src-tauri/src/domains/connections/loopback_tests.rs`](../../src-tauri/src/domains/connections/loopback_tests.rs) | Exercise authentication, jump servers, passphrases, and unknown and changed server keys against local SSH servers. |

## Constraints

- The report must be current, ready, trusted and free of diagnostics. Select a single literal alias. A `Match` block or conditional block anywhere in the report prevents testing.
- The first applicable `HostName`, `User` and `Port` values win in source order. The host defaults to the alias and the port to `22`. `User` is required. In the blocks that apply to a server, a setting that could change the target, the trust or the encryption is honored or refused. Only the first value counts. The test runs no hooks or commands, and forwards nothing except the connection from a jump server to the next one.
- Without an explicit selection, exactly one `IdentityFile` must apply. A selected path must resolve to an assigned key. The test never tries another key.
- Each server in `ProxyJump` needs a user and exactly one identity of its own. Its problems are returned as `Outcome::Jump` with its name. Unknown keys, changed keys and locked keys are not wrapped, because they already name the server or the key file.
- The private key needs restrictive file permissions. If it has a passphrase, a dialog asks for it. `Passphrases` keeps it in Rust memory until sshoji quits, so [Files](files.md) does not ask again. `unlock_key` accepts only a path that a connection asked for. OpenSSH keys encrypted with AES-GCM, ChaCha20-Poly1305 or 3DES, and PEM keys encrypted with DES, are not supported.
- The server key must be in `~/.ssh/known_hosts`. A nonstandard port requires a `[host]:port` entry. If the server is not listed, the user can review the key it presented and add it. If the file holds a different key, the user can review both and replace the saved one. The replacement is refused if the file changed after the review, and it leaves every other line as it was. Nothing is offered when the file has a name pattern that might cover it. The test refuses every host if `known_hosts` contains an `@` marker line or is a link, or if other users can write to it or to `~/.ssh`. For each server, DNS, TCP connection, SSH handshake and authentication share a 10-second deadline, which ends once authentication succeeds.

## Coupling

[Files](files.md) calls `planner::plan` and `transport::authenticated_session`, then sets its own limit for each file request. It compares the `machine` of two connections to tell whether both panes show the same server. That value includes the route, so a server reached directly and through a jump server counts as two. A change to the checks, the deadline or `Outcome` affects every feature that signs in. [Keys](keys.md) uses the same two functions to install a public key. It opens channels and runs fixed scripts on that session, which a connection test never does.

[Hosts](hosts.md) owns the report, matching rules and identity path resolution. [Keys](keys.md) supplies the private-key loader and classifier. [Desktop](desktop.md) exposes `test_connection` with `revision`, `row` and an optional `path`, and `test_host_draft` with the editor session. `trust_server` and `replace_server_key` take the address and fingerprint the user reviewed. `unlock_key` takes the key path and passphrase, and `mod.rs` there clears the stored passphrases on quit. `preview::draft` in [`src-tauri/src/domains/hosts/use_cases/preview.rs`](../../src-tauri/src/domains/hosts/use_cases/preview.rs) builds the drafted report. Keep `Outcome` in [`src-tauri/src/domains/connections/mod.rs`](../../src-tauri/src/domains/connections/mod.rs) aligned with the frontend result labels and icons. For unsupported directives, Rust returns only a recognized name, never its value.
