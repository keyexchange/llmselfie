#!/usr/bin/env bash
# Double-click this file in macOS Finder to launch the LLMSelfie Setup Wizard.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

export PATH="/opt/homebrew/bin:/usr/local/bin:/opt/homebrew/opt/node@22/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed yet. Running the automated installer..."
  bash "$SCRIPT_DIR/install.sh"
  exit 0
fi

if [[ ! -d "$SCRIPT_DIR/node_modules" ]]; then
  echo "Installing LLMSelfie dependencies (first run only)..."
  npm ci --no-audit --no-fund
fi

if [[ ! -d "$SCRIPT_DIR/web/dist" || ! -d "$SCRIPT_DIR/server/dist" ]]; then
  echo "Building LLMSelfie Wizard (first run only)..."
  npm run build
fi

PORT="${LLMSELFIE_PORT:-4310}"
(sleep 1.5 && open "http://127.0.0.1:${PORT}") &
LLMSELFIE_PORT="$PORT" exec npm run start
