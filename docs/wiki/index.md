---
type: Index
description: Where sshoji manages OpenSSH hosts and keys, tests connections, installs public keys on servers, copies and manages files, and stores local organization.
---
<wiki-type>repo</wiki-type>
<scan-sha>15507307b9a26b81c4b92dccb9f45b9228b45642</scan-sha>
<wiki-schema>1</wiki-schema>

# Project signals

## What this repo is

sshoji is a desktop app for inspecting and editing OpenSSH configuration. Users can manage keys and install them on servers, test a host’s SSH connection, including unsaved changes, browse files on this computer and their hosts, copy them between places, delete or rename them, create folders, and organize machines without writing their groups to SSH files. The React interface requests specific actions from Rust, which owns SSH files, network connections, file changes and SQLite.

## Domains

| Domain | Start here | What it does | Detail |
|---|---|---|---|
| hosts | [`src-tauri/src/domains/hosts/`](../../src-tauri/src/domains/hosts) | Inspect and edit OpenSSH host entries | [`docs/wiki/hosts.md`](hosts.md) |
| keys | [`src-tauri/src/domains/keys/`](../../src-tauri/src/domains/keys) | Discover, import and generate SSH keys, and install public keys on servers | [`docs/wiki/keys.md`](keys.md) |
| connections | [`src-tauri/src/domains/connections/`](../../src-tauri/src/domains/connections) | Test SSH authentication for saved hosts and unsaved edits | [`docs/wiki/connections.md`](connections.md) |
| files | [`src-tauri/src/domains/files/`](../../src-tauri/src/domains/files) | Browse this computer and SSH hosts, copy between them, and delete, rename and create folders | [`docs/wiki/files.md`](files.md) |
| workspace | [`src-tauri/src/domains/workspace/`](../../src-tauri/src/domains/workspace) | Organize machines in local storage | [`docs/wiki/workspace.md`](workspace.md) |
| desktop | [`src-tauri/src/apps/desktop/`](../../src-tauri/src/apps/desktop) | Connect the React interface to native actions | [`docs/wiki/desktop.md`](desktop.md) |

## Framework & runtime

- Desktop: Tauri 2, Rust 1.91 or newer, `ssh2` for connection tests, SFTP and installing public keys, and bundled SQLite. See [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml).
- Interface: React 19, TypeScript and Vite. See [`frontend/package.json`](../../frontend/package.json).
- Development: Node 26 or newer, pnpm 12.18.0, rustfmt and the [Tauri desktop prerequisites](https://v2.tauri.app/start/prerequisites/).

## Build / test / lint

Run from the repository root. `pnpm check` checks Rust compilation but does not run Rust tests.

| Purpose | Command | Source |
|---|---|---|
| Install dependencies | `pnpm install --frozen-lockfile` | [`AGENTS.md`](../../AGENTS.md) |
| Start the desktop app | `pnpm dev` | [`package.json`](../../package.json) |
| Start the frontend alone | `pnpm dev:web` | [`package.json`](../../package.json) |
| Lint the frontend | `pnpm lint` | [`package.json`](../../package.json) |
| Check formatting | `pnpm fmt:check` | [`package.json`](../../package.json) |
| Run frontend tests | `pnpm test` | [`package.json`](../../package.json) |
| Check lint, formatting, types, web build, frontend tests and Rust compilation | `pnpm check` | [`package.json`](../../package.json) |
| Run native tests | `cargo test --locked --manifest-path src-tauri/Cargo.toml` | [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml) |
| Build the packages for this system | `pnpm build` | [`package.json`](../../package.json) |
| Sign and pack the universal macOS app | `packaging/macos/bundle.sh` | [`docs/release.md`](../release.md) |
| Collect the licenses of the code inside the app | `node packaging/notices.mjs` | [`docs/release.md`](../release.md) |
| Tag a release | `packaging/release.sh 0.2.0` | [`docs/release.md`](../release.md) |

## DevOps & CI

| Path | Purpose |
|---|---|
| [`.github/workflows/check.yml`](../../.github/workflows/check.yml) | Run `pnpm check`, the native tests and the license check on Linux, for pull requests and `main`. The macOS checks run locally before shipping. |
| [`.github/workflows/release.yml`](../../.github/workflows/release.yml) | Build every package for a version tag, write the checksums and create a draft release. |
| [`.github/actions/setup/`](../../.github/actions/setup) | Install the build tools for both workflows. |
| [`packaging/`](../../packaging) | Hold the release, signing, Linux and package manager files. |
| [`src-tauri/tauri.conf.json`](../../src-tauri/tauri.conf.json) | Set the package contents and dependencies. |

The version comes from [`src-tauri/Cargo.toml`](../../src-tauri/Cargo.toml). Don't add one to `package.json` or `tauri.conf.json`.
