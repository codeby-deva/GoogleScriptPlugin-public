#!/bin/bash
set -euo pipefail

if ! command -v node >/dev/null 2>&1; then
  latest=""
  for candidate in "$HOME"/.nvm/versions/node/*/bin/node /opt/homebrew/bin/node /usr/local/bin/node; do
    if [ -x "$candidate" ]; then
      latest="$candidate"
    fi
  done
  if [ -z "$latest" ]; then
    echo "node not found" >&2
    exit 1
  fi
  export PATH="$(dirname "$latest"):$PATH"
fi

exec node "$(cd "$(dirname "$0")" && pwd)/run-mcp.mjs"
