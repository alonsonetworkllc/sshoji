# sshoji

<atomic-signals>

## Project signals (auto-loaded)

@docs/wiki/index.md

</atomic-signals>


Read the [workspace design](docs/design/ssh-workspace.md) and [business rules](docs/business/ssh-workspace.md) before adding behavior. For React, read the [frontend architecture and rules](frontend/AGENTS.md). This is a local desktop app. Do not add a web server, analytics or broad filesystem, shell or SQL permissions to the webview.

## Native code


Keep business rules in the domain that owns them. Use idiomatic Rust modules under `src-tauri/src/`. Create a module only when it owns real behavior.

| Location | Responsibility |
|---|---|
| `main.rs` and `apps/desktop/mod.rs` | Start Tauri, compose clients and register commands explicitly. |
| `apps/desktop/commands/` | Validate the caller's input, call one use case and translate its result into a safe IPC reply. No SQL, file parsing or business decisions. |
| `domains/<domain>/use_cases/` | One action per module. Coordinate rules, repositories, transactions and external work in `execute`. Return a domain result or named error, not a Tauri response. |
| `domains/<domain>/repositories/` | Read and write through an aggregate root. Name writes for the action. Pass the transaction last. Keep SQL and persistence details here. |
| `domains/<domain>/types.rs` | Domain data and failures. Keep pure rules beside the action. Promote a shared decision into a domain service only when needed. |
| `clients/` | Shared adapters such as SQLite. Put single-domain clients next to their callers. |
| `events/` | Contracts shared across domains. Put reactions in the subscribing domain. Call required work directly, not via an event. |

Keep Tauri out of the domains. Rust owns filesystem access, key handling and SQLite. Expose narrow actions rather than accepting arbitrary paths, SQL or commands. Only Files may list, copy, rename and delete the paths a user browses to, or create folders there. Never log key material, passphrases or raw configuration. Use temporary homes and generated fixtures in tests.

## Checks


Use Node 26, pnpm 12.18.0, Rust with rustfmt and the [Tauri desktop prerequisites](https://v2.tauri.app/start/prerequisites/). Run `pnpm install --frozen-lockfile`, then `pnpm dev` for the app or `pnpm dev:web` for the frontend. Run `pnpm check` for lint, formatting, types, web build, frontend tests and Cargo check. Run affected Rust tests separately. Use `pnpm build` for a native release bundle.

GitHub checks Linux only. Before you push or merge to `main`, or run `packaging/release.sh`, run both commands on a Mac, on the commit you are about to push, merge or release. The version commit that `release.sh` adds doesn't need another run.

```sh
pnpm check
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

If either fails, or you are not on a Mac, stop and tell the user. Do not push, merge or tag. Report both results when you ship. Changes to documentation alone don't need this.
