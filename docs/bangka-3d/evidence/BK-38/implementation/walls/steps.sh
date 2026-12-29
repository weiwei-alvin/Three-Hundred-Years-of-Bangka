#!/usr/bin/env bash
# From the project root, pass an empty output directory as the first argument.
set -eu
out=$(realpath "$1")
for rev in b16f558 13c51bb ba15431 6b0d8ad 3ca8739; do
  tmp=$(mktemp -d)
  git archive "$rev" index.html src/bundle-e src/bk38 vendor/three-0.160.0 \
    assets/ferry.glb assets/pier/{high,low}.glb assets/{gear,shelters}/*.{high,low}.glb \
    assets/{gear,shelters,people,pier}/manifest.json \
    pipeline/release/current/assets/act1-prop-clay_pot-v1-lod0.glb \
    tests/art/walls.mjs tests/bk01/server.mjs | tar -x -C "$tmp"
  ln -s "$PWD/node_modules" "$tmp/node_modules"
  mkdir -p "$out/$rev"
  # Same test poses. Capture only the relevant elevations for this change.
  if [[ "$rev" == 3ca8739 ]]; then
    filter='if(!act)continue;'
  else
    filter="if(!['hut','jamb'].includes(name))continue;"
  fi
  sed -i "/for(const .* of views){/a\     $filter" "$tmp/tests/art/walls.mjs"
  git rev-parse "$rev"
  (cd "$tmp" && SHOTS="$out/$rev" node tests/art/walls.mjs high)
done
