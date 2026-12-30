#!/usr/bin/env bash
# Optional local-only test pack. Input is a folder of owner's original GLBs.
set -euo pipefail
cd "$(dirname "$0")/.."
for pair in '2018_bmw_m5_f90 f90' 'bmw_m5_cs_f90 cs' 'bmw_e36_318ti e36' '2002_mercedes-benz_clk_dtm clk'; do
  read -r source id <<< "$pair"
  path=$(find "${1:-/workspace/attachments}" -name "$source.glb" -type f -print -quit)
  expected=$(grep -A2 "^[[:space:]]*\"$id\": {" godot/vehicle_profiles.gd | sed -n 's/.*"hash":"\([0-9a-f]*\)".*/\1/p')
  echo "$expected  $path" | sha256sum -c -
  cp "$path" "godot/models/$id.vcar"
done
