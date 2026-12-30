#!/usr/bin/env bash
# Build the same driving assertions as a separate test-only Android package.
# Work in a clean copy. Never alter the release preset or use its private key.
set -euo pipefail
sdk="${DRIVE_SDK:-/workspace/drive-sdk}"
bt="$sdk/android/build-tools/36.1.0"
out="$PWD/motion-test.apk"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
git archive HEAD godot | tar -x -C "$temp"
cd "$temp/godot"
sed -i 's/com.veeke3301.drive2/com.veeke3301.motiontest/;s|^exclude_filter=.*|exclude_filter=""|' export_presets.cfg
sed -i 's|^run/main_scene=.*|run/main_scene="res://test.tscn"|' project.godot
cat > test.tscn <<'SCENE'
[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://runner.gd" id="1"]

[node name="Simulation" type="Node"]
script = ExtResource("1")
SCENE
sed -e 's/^extends SceneTree/extends Node/' -e 's/^func _initialize()/func _ready()/' \
  -e 's/root.add_child(car)/add_child(car)/' -e 's/quit(failures)/get_tree().quit(failures)/' tests/motion_test.gd > runner.gd
"$sdk/godot" --headless --import
timeout 60 "$sdk/godot" --headless
"$sdk/godot" --headless --export-release Android "$temp/test.apk"
"$bt/zipalign" -P 16 -f 4 "$temp/test.apk" "$temp/aligned.apk"
keytool -genkeypair -keystore "$temp/ci.p12" -storepass android -alias test -keyalg RSA -validity 1 -dname "CN=CI simulator"
"$bt/apksigner" sign --ks "$temp/ci.p12" --ks-pass pass:android --out "$out" "$temp/aligned.apk"
