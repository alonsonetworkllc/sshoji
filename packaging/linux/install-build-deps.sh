#!/bin/sh
# Installs what the Linux packages and the native tests need on Ubuntu or Debian. Run as root.
set -eu
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends \
    build-essential ca-certificates curl file git perl pkg-config xz-utils \
    libwebkit2gtk-4.1-dev librsvg2-dev xdg-utils \
    openssh-client openssh-server
