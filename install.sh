#!/bin/bash
# Installs the latest Gloria for Mac into Applications:
#   curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/gloria/main/install.sh | bash
set -euo pipefail

[ "$(uname)" = Darwin ] || { echo "This app is for Mac only"; exit 1; }

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

echo "Downloading Gloria…"
curl -fsSL https://github.com/oleksandrhaiu/gloria/releases/latest/download/Gloria.app.tar.gz | tar -xz -C "$dir"
[ -d "$dir/Gloria.app" ] || { echo "Download failed"; exit 1; }

osascript -e 'if application id "com.oleksandrhaiu.me" is running then tell application id "com.oleksandrhaiu.me" to quit' 2>/dev/null || true
# Before 0.5.0 the app was called Kunzite, before 0.2.0 — Me.
rm -rf /Applications/Gloria.app /Applications/Kunzite.app /Applications/Me.app
mv "$dir/Gloria.app" /Applications/
open /Applications/Gloria.app
echo "Done: Gloria is in Applications"
