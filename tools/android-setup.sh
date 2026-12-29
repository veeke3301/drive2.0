#!/usr/bin/env bash
set -euo pipefail
sdk="${DRIVE_SDK:-/workspace/drive-sdk}"
mkdir -p "$sdk"
cd "$sdk"
fetch() {
  local file="${1##*/}"
  if [[ ! -f "$file" ]]; then
    curl -fL --retry 3 "$1" -o "$file.part"
    mv "$file.part" "$file"
  fi
  echo "$2  $file" | sha256sum -c -
}
base=https://github.com/godotengine/godot/releases/download/4.8-stable/Godot_v4.8-stable
fetch "${base}_linux.x86_64.zip" df6cc1aa1dab73ae61bfe9607a4cbcd8e9d8312f1c2792bc7234c2c3bb3b8893
fetch "${base}_export_templates.tpz" b8469c093e25fab3b78c8e3e12474cd962550116ba363eac7bb83adc9c730c78
fetch https://dl.google.com/android/repository/build-tools_r35_linux.zip bd3a4966912eb8b30ed0d00b0cda6b6543b949d5ffe00bea54c04c81e1561d88
fetch https://dl.google.com/android/repository/platform-tools_r37.0.3-linux.zip 214548146cadb2ca3508143d8a1d4be4c59de5bb837253e3ede89ed74cf450d1
unzip -qo Godot_v4.8-stable_linux.x86_64.zip
ln -sf Godot_v4.8-stable_linux.x86_64 godot
touch _sc_
mkdir -p editor_data/export_templates/4.8.stable android/build-tools
unzip -qjo Godot_v4.8-stable_export_templates.tpz templates/android_release.apk -d editor_data/export_templates/4.8.stable
unzip -qo build-tools_r35_linux.zip
ln -sfn ../../android-15 android/build-tools/35.0.0
unzip -qo platform-tools_r37.0.3-linux.zip -d android
cat > editor_data/editor_settings-4.8.tres <<SETTINGS
[gd_resource type="EditorSettings" format=3]
[resource]
export/android/android_sdk_path = "$sdk/android"
export/android/java_sdk_path = "$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")"
SETTINGS
