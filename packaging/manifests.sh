#!/bin/bash
# Writes the Homebrew cask and the AUR files for one release.
# Usage: packaging/manifests.sh SHA256SUMS output-folder
set -euo pipefail
if [ $# -ne 2 ]; then
    echo "Usage: $0 SHA256SUMS output-folder" >&2
    exit 2
fi
packaging=$(cd "$(dirname "$0")" && pwd)
sums=$1
out=$2
version=$("$packaging/field.sh" version)
homepage=$("$packaging/field.sh" homepage)
command=$("$packaging/field.sh" name)
product=$("$packaging/field.sh" productName)
identifier=$("$packaging/field.sh" identifier)
description=$("$packaging/field.sh" description)

sum() { awk -v file="$1" '{ sub(/^\*/, "", $2) } $2 == file { print $1 }' "$sums"; }
need() {
    if [ -z "$2" ]; then
        echo "$sums has no checksum for $1" >&2
        exit 1
    fi
}

label=
caveats=
dmg=$(sum "${product}_${version}_universal.dmg")
if [ -z "$dmg" ]; then
    label=_unsigned
    dmg=$(sum "${product}_${version}_universal_unsigned.dmg")
    caveats='\
  caveats <<~EOS\
    This build is not signed by Apple, so macOS blocks it at first.\
    Open it once, then choose Open Anyway in\
    System Settings > Privacy \& Security.\
  EOS'
fi
amd64=$(sum "${product}_${version}_amd64.deb")
arm64=$(sum "${product}_${version}_arm64.deb")
need "the macOS .dmg" "$dmg"
need "the x86_64 .deb" "$amd64"
need "the arm64 .deb" "$arm64"

render() {
    sed -e "s|@VERSION@|$version|g" -e "s|@HOMEPAGE@|$homepage|g" \
        -e "s|@COMMAND@|$command|g" -e "s|@PRODUCT@|$product|g" \
        -e "s|@IDENTIFIER@|$identifier|g" -e "s|@DESCRIPTION@|$description|g" \
        -e "s|@DMG_SHA256@|$dmg|" -e "s|@DMG_LABEL@|$label|" \
        -e "s|@AMD64_SHA256@|$amd64|" -e "s|@ARM64_SHA256@|$arm64|" \
        -e "${caveats:+s|^@UNSIGNED_CAVEATS@\$|$caveats|}" -e '/^@UNSIGNED_CAVEATS@$/d' "$1"
}
mkdir -p "$out/homebrew/Casks" "$out/aur"
render "$packaging/homebrew/cask.rb.in" > "$out/homebrew/Casks/$command.rb"
render "$packaging/aur/PKGBUILD.in" > "$out/aur/PKGBUILD"
render "$packaging/aur/SRCINFO.in" > "$out/aur/.SRCINFO"
