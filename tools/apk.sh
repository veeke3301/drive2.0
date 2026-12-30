#!/usr/bin/env bash
set -euo pipefail
if [[ -n "${VEKTRA_GLB_DIR:-}" ]]; then
  bash "$(dirname "$0")/stage-vehicles.sh" "$VEKTRA_GLB_DIR"
fi
cd "$(dirname "$0")/../godot"
sdk="${DRIVE_SDK:-/workspace/drive-sdk}"
export XDG_CACHE_HOME="$sdk/cache"
export XDG_DATA_HOME="$sdk/data" XDG_CONFIG_HOME="$sdk/config"
bt="$sdk/android/build-tools/36.1.0"
keydir="$sdk/vektra-signing"
if [[ -f "$keydir/key.p12" || -n "${VEKTRA_GLB_DIR:-}" ]]; then
  for id in f90 cs e36 clk; do
    [[ -s "models/$id.vcar" ]] || { echo "Incomplete garage: missing $id.vcar" >&2; exit 1; }
  done
fi
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"$sdk/godot" --headless --import 2> >(tee "$tmp/import.log" >&2)
if grep -qE "SCRIPT ERROR|Parse Error" "$tmp/import.log"; then exit 1; fi
mkdir -p "$tmp/save/godot/app_userdata/DRIVE 2.0"
printf '%s\n' '[drive]' '"Трафик"=4' > "$tmp/save/godot/app_userdata/DRIVE 2.0/drive.cfg"
XDG_DATA_HOME="$tmp/save" timeout 90 "$sdk/godot" --headless --script res://tests/brand_test.gd
timeout 90 "$sdk/godot" --headless --script res://tests/motion_test.gd
timeout 90 "$sdk/godot" --headless --script res://tests/stream_test.gd
timeout 90 "$sdk/godot" --headless --script res://tests/terrain_benchmark.gd
timeout 90 "$sdk/godot" --headless --script res://tests/smoke.gd
timeout 90 "$sdk/godot" --headless --script res://tests/stage2_test.gd
if compgen -G "models/*.vcar" > /dev/null; then
  timeout 240 "$sdk/godot" --headless --script res://tests/vehicle_test.gd
fi
"$sdk/godot" --headless --export-release Android "$tmp/game.apk"
"$bt/zipalign" -P 16 -f 4 "$tmp/game.apk" "$tmp/aligned.apk"
version=$(sed -n 's/^version\/name="\(.*\)"$/\1/p' export_presets.cfg)
apk="VEKTRA-$version-arm64.apk"
for id in f90 cs e36 clk; do
  if [[ -f "models/$id.vcar" ]]; then
    digest=$(unzip -p "$tmp/aligned.apk" "assets/models/$id.vcar" | sha256sum | cut -d' ' -f1)
    [[ "$digest" =~ ^[a-f0-9]{64}$ ]]
    grep -A2 "^[[:space:]]*\"$id\": {" vehicle_profiles.gd | grep -Fq "\"hash\":\"$digest\""
    echo "Verified bundled GLB: $id"
  fi
done
# Optional handoff to the machine holding the original private key.
if [[ -n "${VEKTRA_UNSIGNED_APK:-}" ]]; then
  cp "$tmp/aligned.apk" "$VEKTRA_UNSIGNED_APK"
fi
if [[ -f "$keydir/key.p12" ]]; then
  "$bt/apksigner" sign --ks "$keydir/key.p12" --ks-pass "file:$keydir/password" --out "$apk" "$tmp/aligned.apk"
  "$bt/apksigner" verify --print-certs "$apk" | grep -Fx "Signer #1 certificate SHA-256 digest: $(cat ../tools/vektra-cert.sha256)"
else
  # The CI runner has no access to the private signing key. Never publish this APK.
  apk="VEKTRA-$version-arm64-ci.apk"
  keytool -genkeypair -keystore "$tmp/test.p12" -storepass android -alias test -keyalg RSA -validity 3650 -dname "CN=VEKTRA CI"
  "$bt/apksigner" sign --ks "$tmp/test.p12" --ks-pass pass:android --out "$apk" "$tmp/aligned.apk"
fi
"$bt/apksigner" verify --verbose "$apk"
"$bt/zipalign" -c -P 16 4 "$apk"
"$bt/aapt2" dump badging "$apk" > "$tmp/info"
grep -E '^(package:|native-code:|sdkVersion:|targetSdkVersion:)' "$tmp/info"
grep -qx "native-code: 'arm64-v8a'" "$tmp/info"
grep -q "^package: name='com.veeke3301.drive2' " "$tmp/info"
grep -q "^application-label:'VEKTRA'" "$tmp/info"
unzip -Z1 "$apk" > "$tmp/files"
grep -Eq '^assets/\.godot/imported/m5_2020\.glb-.*\.scn$' "$tmp/files"
for map in asphalt_02 stony_dirt_path; do
  for channel in Diffuse nor_gl; do
    grep -Eq "^assets/.godot/imported/${map}-${channel}.webp-.*.ctex$" "$tmp/files"
  done
done
if grep -q '^application-debuggable' "$tmp/info"; then exit 1; fi
sha256sum "$apk"
