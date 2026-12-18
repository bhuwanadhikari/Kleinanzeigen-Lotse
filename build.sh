#!/bin/sh
# Builds the Chrome Web Store upload package: dist/kleinanzeigen-lotse-<version>.zip
set -e
cd "$(dirname "$0")"
VERSION=$(node -p "require('./manifest.json').version")
mkdir -p dist
OUT="dist/kleinanzeigen-lotse-$VERSION.zip"
rm -f "$OUT"
zip -r -X "$OUT" manifest.json content.js brave-frame.js panel.css rules.json src \
  icons/icon-16.png icons/icon-32.png icons/icon-48.png icons/icon-128.png
echo "Built $OUT"
unzip -l "$OUT"
