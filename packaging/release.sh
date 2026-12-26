#!/bin/bash
# Sets the version, commits it and tags it. Pushing the tag starts the release build.
# Usage: packaging/release.sh 0.2.0
set -euo pipefail
cd "$(dirname "$0")/.."

fail() {
    echo "$1" >&2
    exit 1
}
export VERSION=${1:-}
[[ $VERSION =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Usage: packaging/release.sh 0.2.0"
[ -z "$(git status --porcelain)" ] || fail "Commit or stash your changes first."
! git rev-parse --quiet --verify "refs/tags/v$VERSION" > /dev/null || fail "Tag v$VERSION already exists."
homepage=$(packaging/field.sh homepage)
export REPOSITORY=${homepage#https://github.com/}
[ "${REPOSITORY%%/*}" != OWNER ] || fail "Set homepage in src-tauri/Cargo.toml to the GitHub repository first."

perl -0pi -e 's/^version = "[^"]*"/version = "$ENV{VERSION}"/m' src-tauri/Cargo.toml
cargo update --quiet --workspace --manifest-path src-tauri/Cargo.toml
perl -pi -e 's|OWNER/REPO|$ENV{REPOSITORY}|g; s|OWNER/tap|(split "/", $ENV{REPOSITORY})[0] . "/tap"|ge' \
    README.md packaging/linux/metainfo.xml

git diff --quiet || git commit --quiet --all --message "chore(release): $VERSION"
git tag --annotate "v$VERSION" --message "$(packaging/field.sh productName) $VERSION"
echo "Tagged v$VERSION. To build it: git push origin HEAD v$VERSION"
