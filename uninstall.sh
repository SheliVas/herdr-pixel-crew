#!/usr/bin/env bash
# Herdr Pixel Crew uninstaller: removes the mod + layout, switching back to "main" first if active.
set -euo pipefail

APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
NAME="pixel-crew"

if command -v herdr-app >/dev/null 2>&1; then
  active="$(herdr-app status 2>/dev/null | sed -n 's/^[[:space:]]*"layout":[[:space:]]*"\([^"]*\)".*/\1/p' | head -n 1 || true)"
  if [ "$active" = "$NAME" ]; then
    herdr-app "do" layout.switch --name main && echo "✓ Switched layout back to main"
  fi
fi

removed=0
if [ -e "$APP/mods/$NAME" ]; then rm -rf "$APP/mods/$NAME"; echo "✓ Removed $APP/mods/$NAME"; removed=1; fi
if [ -e "$APP/layouts/$NAME.json" ]; then rm -f "$APP/layouts/$NAME.json"; echo "✓ Removed $APP/layouts/$NAME.json"; removed=1; fi
[ "$removed" = 1 ] || echo "• Nothing to remove: Pixel Crew is not installed in $APP"
echo "Backups from earlier installs (if any) stay in ~/.cache/pixel-crew-backups/."
