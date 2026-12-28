#!/usr/bin/env bash
# Same Playwright replay, swapping which site visits the dock. Keep game assets untouched.
set -eu
entry=$(mktemp tests/river/cross-XXXXXXXX.mjs)
trap 'rm -f "$entry"' EXIT
sed "s/if(level==='lite')await move('w'/if(level==='high')await move('w'/" tests/river/run.mjs >"$entry"
node "$entry" 09
