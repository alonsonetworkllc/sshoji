#!/bin/bash
# Signs and packs the app that `pnpm tauri build --no-bundle` compiled.
# Usage: packaging/macos/bundle.sh [target]
set -euo pipefail
cd "$(dirname "$0")/../.."

target=${1:-universal-apple-darwin}
bundle=src-tauri/target/$target/release/bundle
credentials=(APPLE_CERTIFICATE APPLE_CERTIFICATE_PASSWORD APPLE_SIGNING_IDENTITY APPLE_ID APPLE_PASSWORD APPLE_TEAM_ID)

# GitHub passes a missing secret as an empty value, which Tauri would try to use.
missing=()
for name in "${credentials[@]}"; do
    if [ -z "${!name:-}" ]; then
        unset "$name"
        missing+=("$name")
    fi
done
if [ ${#missing[@]} -gt 0 ] && [ ${#missing[@]} -lt ${#credentials[@]} ]; then
    echo "Set all the Apple values or none. Missing: ${missing[*]}" >&2
    exit 1
fi

# With CI set, Tauri does not open Finder windows to arrange the disk image.
export CI=true
rm -rf "$bundle"
pnpm tauri bundle --target "$target" --bundles app,dmg

app=$(echo "$bundle"/macos/*.app)
codesign --verify --deep --strict "$app"
if [ ${#missing[@]} -eq 0 ]; then
    xcrun stapler validate "$app"
    spctl --assess --type execute "$app"
else
    for image in "$bundle"/dmg/*.dmg; do
        mv "$image" "${image%.dmg}_unsigned.dmg"
    done
    echo "No Apple certificate: this build is unsigned and macOS will ask before opening it."
fi
ls "$bundle"/dmg/*.dmg
