#!/usr/bin/env bash
# Package the four exact source files, even if renamed by a file picker.
set -euo pipefail
source_dir=$(realpath -- "${1:-/workspace/attachments}")
[[ -d "$source_dir" ]] || { echo "Missing GLB folder: $source_dir" >&2; exit 1; }
cd "$(dirname "$0")/.."
declare -A sources=()
while IFS= read -r -d '' path; do
  digest=$(sha256sum < "$path" | cut -d' ' -f1)
  sources[$digest]="$path"
done < <(find "$source_dir" -type f -iname '*.glb' -print0)
declare -A verified=()
for id in f90 cs e36 clk; do
  expected=$(grep -A2 "^[[:space:]]*\"$id\": {" godot/vehicle_profiles.gd | sed -n 's/.*"hash":"\([0-9a-f]*\)".*/\1/p')
  [[ "$expected" =~ ^[0-9a-f]{64}$ ]]
  if [[ -z "${sources[$expected]:-}" ]]; then
    echo "Missing original GLB: $id ($expected)" >&2
    continue
  fi
  verified[$id]=${sources[$expected]}
done
[[ ${#verified[@]} == 4 ]] || exit 1
for id in f90 cs e36 clk; do
  cp -- "${verified[$id]}" "godot/models/$id.vcar"
done
