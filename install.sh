#!/bin/bash
# Installs the latest Kunzite for Mac into Applications:
#   curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.sh | bash
set -euo pipefail

[ "$(uname)" = Darwin ] || { echo "This app is for Mac only"; exit 1; }

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

echo "Downloading Kunzite…"
curl -fsSL https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite.app.tar.gz | tar -xz -C "$dir"
[ -d "$dir/Kunzite.app" ] || { echo "Download failed"; exit 1; }

osascript -e 'if application id "com.oleksandrhaiu.me" is running then tell application id "com.oleksandrhaiu.me" to quit' 2>/dev/null || true
# Before 0.2.0 the app was called Me.
rm -rf /Applications/Kunzite.app /Applications/Me.app
mv "$dir/Kunzite.app" /Applications/
open /Applications/Kunzite.app
echo "Done: Kunzite is in Applications"
