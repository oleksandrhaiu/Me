#!/bin/bash
# Ставит последнюю версию Me для Mac в «Программы»:
#   curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.sh | bash
set -euo pipefail

[ "$(uname)" = Darwin ] || { echo "Это приложение только для Mac"; exit 1; }

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

echo "Скачиваю Me…"
curl -fsSL https://github.com/oleksandrhaiu/Me/releases/latest/download/Me.app.tar.gz | tar -xz -C "$dir"
[ -d "$dir/Me.app" ] || { echo "Не получилось скачать"; exit 1; }

osascript -e 'if application id "com.oleksandrhaiu.me" is running then tell application id "com.oleksandrhaiu.me" to quit' 2>/dev/null || true
rm -rf /Applications/Me.app
mv "$dir/Me.app" /Applications/
open /Applications/Me.app
echo "Готово: Me в «Программах»"
