#!/bin/bash
set -euo pipefail

if ! command -v npx >/dev/null 2>&1; then
  latest=""
  for candidate in "$HOME"/.nvm/versions/node/*/bin/npx /opt/homebrew/bin/npx /usr/local/bin/npx; do
    if [ -x "$candidate" ]; then
      latest="$candidate"
    fi
  done
  if [ -z "$latest" ]; then
    echo "npx not found" >&2
    exit 1
  fi
  export PATH="$(dirname "$latest"):$PATH"
fi

exec npx -y @google/clasp@3.4.1 mcp
