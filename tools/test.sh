#!/usr/bin/env bash
# Runs the tests in tests/ with Node and jsdom, without Foundry.
# jsdom is installed into the temp folder, so the repo (on Google Drive) needs no node_modules.
set -euo pipefail
cd "$(dirname "$0")/.."
DEPS="${TMPDIR:-/tmp}/nhnn-test-deps"
if [ ! -d "$DEPS/node_modules/jsdom" ]; then
    mkdir -p "$DEPS"
    npm install --prefix "$DEPS" --ignore-scripts --no-audit --no-fund --silent jsdom@25.0.1
fi
JSDOM_PATH="$DEPS/node_modules/jsdom/lib/api.js" node --test tests/*.test.js
