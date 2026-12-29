<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/lockup-dark.svg">
    <img alt="sshoji" src="assets/brand/lockup-light.svg" width="320">
  </picture>
</div>

A desktop app for the SSH setup you already have. Find a host by name, group or key, see which file each setting comes from, and review every change before it is saved. It runs on macOS and Linux.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/hosts-dark.png">
  <img alt="The sshoji window with a list of hosts. A database server is selected, showing its connection settings, key and two port forwards." src="assets/screenshots/hosts-light.png" width="860">
</picture>

- **Hosts:** edit entries in your own OpenSSH config, and organize them in groups with notes and icons. Undo a save or restore an earlier version.
- **Keys:** find, import and generate keys, and see which hosts use each one. Install a public key on a server.
- **Files:** browse a host and copy files between places. Rename, delete and create folders on either side.
- **Connections:** test a host before you need it, including through jump servers and with keys that have a passphrase.
- **Port forwards:** save them and switch them on when you need them.
- **Terminal:** open a session in the terminal app you already use.

In English, Spanish, Portuguese, German, French, Italian, Chinese, Japanese, Russian, Ukrainian and Hindi.

| System | Terminals |
|---|---|
| macOS | Warp, iTerm, Terminal |
| Linux | The system default (`x-terminal-emulator`), GNOME Terminal, GNOME Console, Ptyxis, Konsole, Ghostty, Kitty, Alacritty, WezTerm, XTerm |

## Install

### macOS

Needs macOS 14 or newer, on Apple silicon or Intel. With Homebrew:

```sh
brew install --cask alonsonetworkllc/tap/sshoji
```

Or download the `.dmg` from the [latest release](../../releases/latest), open it, and drag sshoji to Applications.

If the file name ends in `_unsigned`, Apple has not checked that build and macOS blocks it at first. Open it once, then choose **Open Anyway** in **System Settings > Privacy & Security**.

### Linux

Packages are built for x86_64 and arm64. Download the one for your system from the [latest release](../../releases/latest):

| System | Install |
|---|---|
| Ubuntu 22.04, Debian 12 or newer | `sudo apt install ./sshoji_*.deb` |
| Fedora 36 or newer | `sudo dnf install ./sshoji-*.rpm` |
| Arch Linux | Install `sshoji-bin` from the AUR |
| Others with glibc 2.35 or newer | `chmod +x sshoji_*.AppImage`, then run it |

The AppImage uses the OpenSSH client and FUSE on your system. Most desktop systems include both.

## Open it from a terminal

```sh
sshoji
```

This opens the window and returns the prompt. If the app is already open, it comes to the front.

Homebrew and the `.deb`, `.rpm` and AUR packages set up the command. If you installed from the `.dmg`, run this once:

```sh
sudo mkdir -p /usr/local/bin && sudo ln -sf /Applications/sshoji.app/Contents/Resources/launcher /usr/local/bin/sshoji
```

## Security

- The app reads your own SSH config files. **Connect** and port forwards run the `ssh` on your computer. Connection tests, Files and key installs use an SSH client built into the app.
- It has no account, no server and no telemetry.
- It connects only to hosts you choose. A new server's key is added to `known_hosts` only after you accept it.
- Your private keys stay on your computer. Importing a key makes a private copy and leaves the original in place.
- A passphrase stays in memory until you quit the app. It is never saved.
- You see the exact change before the app writes to an SSH config file, and it keeps a backup of the previous version.
- Groups, notes and icons live in a separate local database, never in your SSH files.
- Each release lists SHA-256 checksums in `SHA256SUMS`.

## Build from source

You need [Rust](https://rustup.rs) 1.91 or newer, Node.js 26 or newer, [pnpm](https://pnpm.io) and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your system.

```sh
pnpm install --frozen-lockfile
pnpm setup:notices
pnpm build
```

`setup:notices` installs `cargo-about`, which collects the licenses of the code inside the app.

The packages for your system land in `src-tauri/target/release/bundle/`. The [release guide](docs/release.md) covers versions, signing and publishing.

## License

[MIT](LICENSE). Each package includes the licenses of the software it contains, in `third-party-notices.txt`.
