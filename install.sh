#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="${HOME}/.gemini/config/plugins"
mkdir -p "${PLUGIN_ROOT}"

for name in agy-pixel-neko-composer agy-gemini-boot-intro; do
  src="${SCRIPT_DIR}/plugins/${name}"
  dst="${PLUGIN_ROOT}/${name}"
  rm -rf "${dst}"
  cp -R "${src}" "${dst}"
  echo "[OK] Installed ${name} -> ${dst}"
done

echo ""
echo "Installation complete! Restart Antigravity or enable both plugins in the Plugins panel."
