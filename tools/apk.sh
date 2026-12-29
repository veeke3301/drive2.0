#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../godot"
sdk="${DRIVE_SDK:-/workspace/drive-sdk}"
export XDG_CACHE_HOME="$sdk/cache"
export XDG_DATA_HOME="$sdk/data" XDG_CONFIG_HOME="$sdk/config"
bt="$sdk/android/build-tools/36.1.0"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"$sdk/godot" --headless --import 2> >(tee "$tmp/import.log" >&2)
if grep -qE "SCRIPT ERROR|Parse Error" "$tmp/import.log"; then exit 1; fi
timeout 90 "$sdk/godot" --headless --script res://tests/motion_test.gd
timeout 90 "$sdk/godot" --headless --script res://tests/stream_test.gd
timeout 90 "$sdk/godot" --headless --script res://tests/smoke.gd
"$sdk/godot" --headless --export-release Android "$tmp/game.apk"
"$bt/zipalign" -P 16 -f 4 "$tmp/game.apk" "$tmp/aligned.apk"
keytool -genkeypair -keystore "$tmp/test.p12" -storepass android -alias drive -keyalg RSA -validity 3650 -dname "CN=Drive Test"
apk=Drive2-0.8.0-arm64.apk
"$bt/apksigner" sign --ks "$tmp/test.p12" --ks-pass pass:android --out "$apk" "$tmp/aligned.apk"
"$bt/apksigner" verify --verbose "$apk"
"$bt/zipalign" -c -P 16 4 "$apk"
"$bt/aapt2" dump badging "$apk" > "$tmp/info"
grep -E '^(package:|native-code:|sdkVersion:|targetSdkVersion:)' "$tmp/info"
grep -qx "native-code: 'arm64-v8a'" "$tmp/info"
unzip -Z1 "$apk" > "$tmp/files"
grep -Eq '^assets/\.godot/imported/m5_2020\.glb-.*\.scn$' "$tmp/files"
for map in asphalt_02 stony_dirt_path; do
  for channel in Diffuse nor_gl; do
    grep -Eq "^assets/.godot/imported/${map}-${channel}.webp-.*.ctex$" "$tmp/files"
  done
done
if grep -q '^application-debuggable' "$tmp/info"; then exit 1; fi
sha256sum "$apk"
