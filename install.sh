#!/usr/bin/env bash
set -euo pipefail

# LLMSelfie One-Click macOS Installer
# https://github.com/keyexchange/llmselfie

REPO_URL="${LLMSELFIE_REPO:-https://github.com/keyexchange/llmselfie.git}"
INSTALL_DIR="${LLMSELFIE_DIR:-$HOME/llmselfie}"
PORT="${LLMSELFIE_PORT:-4310}"

echo ""
echo "  LLMSelfie · Private Mac AI & OctopAI Setup Wizard"
echo "  -------------------------------------------------"
echo ""

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "  [Note] Non-macOS host detected. LLMSelfie works best on Apple Silicon Macs."
fi

# 1. Ensure Node.js 20+ is installed (via Homebrew on macOS if missing)
ensure_node() {
  if command -v node >/dev/null 2>&1; then
    local major
    major="$(node -v | sed 's/^v//' | cut -d. -f1)"
    if [[ "$major" -ge 20 ]]; then
      echo "  [OK] Node.js $(node -v) detected."
      return 0
    fi
  fi

  if [[ "$(uname -s)" == "Darwin" ]]; then
    if ! command -v brew >/dev/null 2>&1; then
      echo "  [1/4] Installing Homebrew (macOS package manager)..."
      /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
      if [[ -x /opt/homebrew/bin/brew ]]; then
        eval "$(/opt/homebrew/bin/brew shellenv)"
      elif [[ -x /usr/local/bin/brew ]]; then
        eval "$(/usr/local/bin/brew shellenv)"
      fi
    fi
    echo "  [2/4] Installing Node.js 22 via Homebrew..."
    brew install node@22 || brew install node
    export PATH="/opt/homebrew/opt/node@22/bin:/usr/local/opt/node@22/bin:$PATH"
  else
    echo "  [Error] Please install Node.js 20+ from https://nodejs.org and re-run."
    exit 1
  fi
}

ensure_node

# 2. Clone or update LLMSelfie
if [[ -d "$INSTALL_DIR/.git" ]]; then
  echo "  [3/4] Updating existing LLMSelfie installation in $INSTALL_DIR..."
  git -C "$INSTALL_DIR" pull --ff-only
else
  echo "  [3/4] Cloning LLMSelfie to $INSTALL_DIR..."
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

# 3. Install dependencies and build production bundle
echo "  [4/4] Building LLMSelfie Setup Wizard..."
cd "$INSTALL_DIR"
npm ci --no-audit --no-fund
npm run build

# 4. Launch server and open browser
echo ""
echo "  Starting LLMSelfie on http://127.0.0.1:${PORT}"
echo "  Press Ctrl+C to stop the wizard at any time."
echo ""

if [[ "$(uname -s)" == "Darwin" ]]; then
  (sleep 1.5 && open "http://127.0.0.1:${PORT}") &
fi

LLMSELFIE_PORT="$PORT" exec npm run start
