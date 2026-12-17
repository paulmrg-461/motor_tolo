#!/usr/bin/env bash
# Desinstalador para usuario de MOTOR TOLO 3D en Linux
set -euo pipefail
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
DEST="$DATA_HOME/motor-tolo-3d"
rm -rf "$DEST"
rm -f "$HOME/.local/bin/motor-tolo-3d"
rm -f "$DATA_HOME/applications/motor-tolo-3d.desktop"
rm -f "$DATA_HOME/icons/hicolor/512x512/apps/motor-tolo-3d.png"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$DATA_HOME/applications" >/dev/null 2>&1 || true
fi
echo "MOTOR TOLO 3D fue desinstalado."
