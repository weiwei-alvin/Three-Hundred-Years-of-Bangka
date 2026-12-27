#!/usr/bin/env bash
set -eu
git --version
node --version
node -e 'if(parseInt(process.versions.node)<20)process.exit(1)'
git rev-parse --show-toplevel
if [[ $# == 1 ]]; then
  node scripts/verify-tool-evidence.mjs --probe "$1"
fi
