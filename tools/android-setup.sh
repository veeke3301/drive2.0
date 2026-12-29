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
fetch https://dl.google.com/android/repository/build-tools_r36.1_linux.zip a7b5889e4a79fcf3b0976bef40d401f4240fb1eed891d9d91169da1111e11d78
fetch https://dl.google.com/android/repository/platform-tools_r37.0.3-linux.zip 214548146cadb2ca3508143d8a1d4be4c59de5bb837253e3ede89ed74cf450d1
fetch https://dl.google.com/android/repository/platform-36_r02.zip 37607369a28c5b640b3a7998868d45898ebcb777565a0e85f9acf36f29631d2e
mkdir -p android/platforms
unzip -qo platform-36_r02.zip -d android/platforms
fetch https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip 7ec965280a073311c339e571cd5de778b9975026cfcbe79f2b1cdcb1e15317ee
unzip -qo commandlinetools-linux-13114758_latest.zip
mkdir -p android/cmdline-tools
ln -sfn ../../cmdline-tools android/cmdline-tools/latest
unzip -qo Godot_v4.8-stable_linux.x86_64.zip
ln -sf Godot_v4.8-stable_linux.x86_64 godot
touch _sc_
mkdir -p editor_data/export_templates/4.8.stable android/build-tools
unzip -qjo Godot_v4.8-stable_export_templates.tpz templates/android_release.apk -d editor_data/export_templates/4.8.stable
unzip -qo build-tools_r36.1_linux.zip
ln -sfn ../../android-16 android/build-tools/36.1.0
unzip -qo platform-tools_r37.0.3-linux.zip -d android
cat > editor_data/editor_settings-4.8.tres <<SETTINGS
[gd_resource type="EditorSettings" format=3]
[resource]
export/android/android_sdk_path = "$sdk/android"
export/android/java_sdk_path = "$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")"
SETTINGS
