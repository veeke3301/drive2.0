#!/usr/bin/env bash
# Disposable CI emulator only. Never clear a user's app data.
set -euo pipefail
pkg=com.veeke3301.drive2
mkdir -p device-results
report() {
  adb logcat -d > device-results/logcat.txt
  adb shell dumpsys meminfo "$pkg" > device-results/memory.txt
  grep -Ei 'SCRIPT ERROR|SHADER ERROR|Fatal signal|FATAL EXCEPTION|Godot Engine|Vulkan .*Device|Failed to initialize| E godot' device-results/logcat.txt | head -8 | while read -r line; do echo "::notice::$line"; done || true
  grep 'TOTAL PSS:' device-results/memory.txt | head -1 | while read -r line; do echo "::notice::$line"; done || true
}
trap report EXIT
echo "::notice::Android ABIs $(adb shell getprop ro.product.cpu.abilist)"
adb shell wm size 540x960
adb shell wm density 180
adb install candidate/VEKTRA-*-arm64.apk || { echo "::error::Installation failed"; exit 1; }
adb shell monkey -p "$pkg" -c android.intent.category.LAUNCHER 1
sleep 25
pid=$(adb shell pidof "$pkg")
adb exec-out screencap -p > device-results/menu.png
adb shell input tap 115 491
sleep 16
adb shell input swipe 890 470 890 470 8000
adb exec-out screencap -p > device-results/road.png
test "$pid" = "$(adb shell pidof "$pkg")"
adb shell dumpsys SurfaceFlinger --list > device-results/layers.txt
layer=$(grep -m1 "SurfaceView.*$pkg.*BLAST" device-results/layers.txt || true)
if [[ -n "$layer" ]]; then
  adb shell "dumpsys SurfaceFlinger --latency '$layer'" > device-results/times.txt
  awk '$2>0 && $2<9e18 {if (n==0) first=$2; last=$2; n++} END {if(n>1 && last>first) print "::notice::SurfaceFlinger samples",n,"FPS",(n-1)*1e9/(last-first)}' device-results/times.txt
fi
if adb logcat -d | grep -E 'SCRIPT ERROR|SHADER ERROR|FATAL EXCEPTION|Fatal signal' > device-results/errors.txt; then exit 1; fi
