#!/usr/bin/env bash
# Downloads multiplexer.sh from GitHub and installs it as the "mux" command.
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run with sudo"; exit 1; }
URL="https://raw.githubusercontent.com/wavy07/clients/main/multiplexer.sh"
command -v curl >/dev/null || { apt-get update -y; apt-get install -y curl; }
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT
curl -fsSL "$URL" -o "$TMP"
bash -n "$TMP"
bash "$TMP" install </dev/null
