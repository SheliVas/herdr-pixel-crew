#!/usr/bin/env bash
# Herdr Pixel Crew installer: copies the mod + layout into your Herdr app home.
# Safe to re-run: any existing copy is backed up to ~/.cache/pixel-crew-backups/<timestamp>/ first.
set -euo pipefail

# Usage: ./install.sh [--mod-only | --assets-only | --help]
#   (default)      install the mod + the pixel-crew layout (your other layouts, incl. main, are untouched)
#   --mod-only     install only mods/pixel-crew (no layout); add surfaces to your own layout yourself
#   --assets-only  install nothing; print where the standalone sprite asset pack lives
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODE="full"
for arg in "$@"; do
  case "$arg" in
    --mod-only) MODE="mod" ;;
    --assets-only) MODE="assets" ;;
    -h|--help) grep '^#   \|^# Usage' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "✗ Unknown option: $arg (try --help)" >&2; exit 2 ;;
  esac
done

if [ "$MODE" = "assets" ]; then
  cat <<MSG
The 16-bit sprite asset pack needs no install: it is plain PNGs + manifest.json in
  $SRC/assets/
Copy it into any app, site, or mod (see assets/README.md). Pre-sliced 4x frames also live in
  $SRC/mod/pixel-crew/sprites/
Nothing was installed.
MSG
  exit 0
fi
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
WITH_LAYOUT=1
[ "$MODE" = "mod" ] && WITH_LAYOUT=0

if [ -e "$APP/mods/$NAME" ] || { [ "$WITH_LAYOUT" = 1 ] && [ -e "$APP/layouts/$NAME.json" ]; }; then
  BACKUP="$HOME/.cache/pixel-crew-backups/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$BACKUP"
  if [ -e "$APP/mods/$NAME" ]; then mv "$APP/mods/$NAME" "$BACKUP/mod-$NAME"; fi
  if [ "$WITH_LAYOUT" = 1 ] && [ -e "$APP/layouts/$NAME.json" ]; then cp "$APP/layouts/$NAME.json" "$BACKUP/$NAME.json"; fi
  echo "• Backed up previous install to $BACKUP"
fi

cp -R "$SRC/mod/$NAME" "$APP/mods/$NAME"
echo "✓ Installed mod    → $APP/mods/$NAME"
if [ "$WITH_LAYOUT" = 1 ]; then
  cp "$SRC/layout/$NAME.json" "$APP/layouts/$NAME.json"
  echo "✓ Installed layout → $APP/layouts/$NAME.json"
else
  echo "• --mod-only: no layout installed. Add surfaces to your own layout (README → Mix & Match)."
fi

if command -v herdr-app >/dev/null 2>&1; then
  echo "• Running herdr-app check…"
  herdr-app check "$APP/mods/$NAME"
else
  echo "• herdr-app not on PATH: skipped 'herdr-app check'."
fi

[ "$WITH_LAYOUT" = 1 ] || exit 0

cat <<MSG

Next step — switch to the Pixel Crew layout (your main layout is untouched):
  herdr-app do layout.switch --name $NAME
or open Herdr's Command Palette and type "Pixel Crew".
Revert anytime: herdr-app do layout.switch --name main   (or ⌘⇧P → "Pixel Crew: Revert to main layout")
MSG
