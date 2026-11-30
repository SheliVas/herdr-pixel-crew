#!/usr/bin/env bash
# Herdr Pixel Crew installer: copies the mod + layout into your Herdr app home.
# Safe to re-run: any existing copy is backed up to ~/.cache/pixel-crew-backups/<timestamp>/ first.
set -euo pipefail

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
NAME="pixel-crew"

if [ ! -d "$APP" ]; then
  echo "✗ Herdr app home not found: $APP" >&2
  echo "  Install and open Herdr Desktop once, or set HERDR_APP_HOME." >&2
  exit 1
fi
[ -d "$SRC/mod/$NAME" ] && [ -f "$SRC/layout/$NAME.json" ] || { echo "✗ Run install.sh from the repo root." >&2; exit 1; }

mkdir -p "$APP/mods" "$APP/layouts"

BACKUP=""
if [ -e "$APP/mods/$NAME" ] || [ -e "$APP/layouts/$NAME.json" ]; then
  BACKUP="$HOME/.cache/pixel-crew-backups/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP"
  [ -e "$APP/mods/$NAME" ] && mv "$APP/mods/$NAME" "$BACKUP/mod-$NAME"
  [ -e "$APP/layouts/$NAME.json" ] && cp "$APP/layouts/$NAME.json" "$BACKUP/$NAME.json"
  echo "• Backed up previous install to $BACKUP"
fi

cp -R "$SRC/mod/$NAME" "$APP/mods/$NAME"
cp "$SRC/layout/$NAME.json" "$APP/layouts/$NAME.json"
echo "✓ Installed mod    → $APP/mods/$NAME"
echo "✓ Installed layout → $APP/layouts/$NAME.json"

if command -v herdr-app >/dev/null 2>&1; then
  echo "• Running herdr-app check…"
  herdr-app check "$APP/mods/$NAME"
else
  echo "• herdr-app not on PATH: skipped 'herdr-app check'."
fi

cat <<MSG

Next step — switch to the Pixel Crew layout:
  herdr-app do layout.switch --name $NAME
or open Herdr's Command Palette and type "Pixel Crew".
MSG
