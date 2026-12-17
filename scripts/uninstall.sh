#!/usr/bin/env bash
set -euo pipefail

INSTALL_DIR="${LLMSELFIE_DIR:-$HOME/llmselfie}"
STATE_DIR="$HOME/.llmselfie"

echo "Removing LLMSelfie installation ($INSTALL_DIR) and config ($STATE_DIR)..."
echo "Note: Your downloaded GGUF models in ~/.lmstudio/models are preserved."

rm -rf "$INSTALL_DIR" "$STATE_DIR"
echo "Done."
