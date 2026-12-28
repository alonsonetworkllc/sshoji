# Release guide

GitHub doesn't run the tests on macOS. Run them on your Mac first:

```sh
pnpm check
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Then tag the release:

```sh
packaging/release.sh 0.2.0
git push origin HEAD v0.2.0
```

The script sets the version, commits it and tags it. Pushing the tag starts the [release workflow](../.github/workflows/release.yml), which builds every package and creates a draft release. Nobody sees the draft until you publish it.

The version lives only in [`src-tauri/Cargo.toml`](../src-tauri/Cargo.toml). The app, the packages and the scripts read it from there.

## Before the first release

1. Set `homepage` in `src-tauri/Cargo.toml` to the GitHub repository. This is the only place that holds the owner. The release script copies it to the README and the Linux store page, and expects the Homebrew tap to be `OWNER/homebrew-tap`.
2. Make the repository public. Homebrew and the AUR can't download from a private one.
3. Add the Apple secrets below, or release without them. The `.dmg` name then ends in `_unsigned`.

## Publish

1. Open the draft release. It has the packages below and `SHA256SUMS`.
2. Install one package on macOS and one on Linux, and try them.
3. Publish the draft.
4. From the workflow run, download the `homebrew-and-aur` artifact.
5. Copy `homebrew/Casks/sshoji.rb` to `Casks/` in the tap repository and push it.
6. Copy `aur/PKGBUILD` and `aur/.SRCINFO` to a clone of `ssh://aur@aur.archlinux.org/sshoji-bin.git` and push it.

If the workflow fails after it creates the draft, delete the draft before you run it again.

| Package | Systems |
|---|---|
| `.dmg` | macOS 14 or newer, Apple silicon and Intel in one file |
| `.deb` | Ubuntu 22.04, Debian 12 or newer |
| `.rpm` | Fedora 36 or newer |
| `.AppImage` | Other systems with glibc 2.35 or newer |

The Linux packages are built on Ubuntu 22.04, the oldest release with both the web view they need and long support. Red Hat Enterprise Linux 9 has neither that web view nor a new enough glibc.

To write the package manager files again from a release:

```sh
packaging/manifests.sh SHA256SUMS homebrew-and-aur
```

## Third-party licenses

Every package includes `third-party-notices.txt`, with the licenses of the Rust, JavaScript and C code in the app. `packaging/notices.mjs` writes it during each package build, so there is no copy to keep up to date.

The build and the check on each pull request stop if a Rust dependency has a license that [`packaging/about.toml`](../packaging/about.toml) doesn't list. Check that license before you add it. If a new crate brings its own C code, add that code to the list in `notices.mjs`.

## Sign the macOS app

Signing needs a paid [Apple Developer](https://developer.apple.com/programs/) account. Only the Account Holder can create this certificate.

1. In Keychain Access on your Mac, choose **Keychain Access > Certificate Assistant > Request a Certificate From a Certificate Authority**. Enter your email, choose **Saved to disk** and save the file.
2. In [Certificates, IDs & Profiles](https://developer.apple.com/account/resources/certificates/list), add a certificate, choose **Developer ID Application** and upload that file.
3. Download the `.cer` file and open it to add it to your keychain.
4. In Keychain Access, open **My Certificates**, expand the certificate, right-click its private key and choose **Export**. Save it as `cert.p12` with a new password.
5. Turn it into text for GitHub, and find its full name:

   ```sh
   openssl base64 -A -in cert.p12 -out certificate-base64.txt
   security find-identity -v -p codesigning
   ```

6. Create an [app-specific password](https://support.apple.com/en-us/102654) for your Apple Account. Apple uses it to accept the app for notarization.
7. On GitHub, open **Settings > Secrets and variables > Actions** and add these repository secrets:

   | Secret | Value |
   |---|---|
   | `APPLE_CERTIFICATE` | The contents of `certificate-base64.txt` |
   | `APPLE_CERTIFICATE_PASSWORD` | The password you gave `cert.p12` |
   | `APPLE_SIGNING_IDENTITY` | The full name, such as `Developer ID Application: Your Name (TEAMID)` |
   | `APPLE_ID` | The email of your Apple Account |
   | `APPLE_PASSWORD` | The app-specific password |
   | `APPLE_TEAM_ID` | The Team ID on the [membership page](https://developer.apple.com/account#MembershipDetailsCard) |

8. Delete `cert.p12` and `certificate-base64.txt`, or move them somewhere safe.

Set all of them or none. With some missing, the build stops and names them. See also [Tauri's signing guide](https://v2.tauri.app/distribute/sign/macos/).

## Build the packages yourself

On a Mac:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
pnpm install --frozen-lockfile
pnpm setup:notices
pnpm tauri build --target universal-apple-darwin --no-bundle
packaging/macos/bundle.sh
```

To sign, export the values in the table before the last command.

On Ubuntu 22.04, or in an `ubuntu:22.04` container, with Rust, Node.js and pnpm installed:

```sh
sudo packaging/linux/install-build-deps.sh
pnpm install --frozen-lockfile
pnpm setup:notices
pnpm build
```
