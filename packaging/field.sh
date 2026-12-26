#!/bin/sh
# Prints a value of the app: name, version, description or homepage from src-tauri/Cargo.toml,
# productName or identifier from src-tauri/tauri.conf.json.
app=$(dirname "$0")/../src-tauri
case $1 in
    name | version | description | homepage) sed -n "s/^$1 = \"\(.*\)\"\$/\1/p" "$app/Cargo.toml" | head -n 1 ;;
    productName | identifier) sed -n "s/^ *\"$1\": \"\(.*\)\",\$/\1/p" "$app/tauri.conf.json" | head -n 1 ;;
    *) echo "Unknown field: $1" >&2; exit 2 ;;
esac
