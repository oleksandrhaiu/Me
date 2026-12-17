#!/bin/bash
# Ставит последнюю версию Kunzite для Mac в «Программы»:
#   curl -fsSL https://raw.githubusercontent.com/oleksandrhaiu/Me/main/install.sh | bash
set -euo pipefail

[ "$(uname)" = Darwin ] || { echo "Это приложение только для Mac"; exit 1; }

dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT

echo "Скачиваю Kunzite…"
curl -fsSL https://github.com/oleksandrhaiu/Me/releases/latest/download/Kunzite.app.tar.gz | tar -xz -C "$dir"
[ -d "$dir/Kunzite.app" ] || { echo "Не получилось скачать"; exit 1; }

osascript -e 'if application id "com.oleksandrhaiu.me" is running then tell application id "com.oleksandrhaiu.me" to quit' 2>/dev/null || true
# До версии 0.2.0 приложение называлось Me.
rm -rf /Applications/Kunzite.app /Applications/Me.app
mv "$dir/Kunzite.app" /Applications/
open /Applications/Kunzite.app
echo "Готово: Kunzite в «Программах»"
