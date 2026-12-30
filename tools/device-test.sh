#!/usr/bin/env bash
# Disposable CI emulator only. Never clear a user's app data.
set -euo pipefail
pkg=com.veeke3301.drive2
mkdir -p device-results
report() {
  adb logcat -d > device-results/logcat.txt
  grep -Ei 'Godot|Fatal signal| ANR |com.veeke3301.drive2' device-results/logcat.txt | tail -24 | while read -r line; do echo "::notice::${line:0:270}"; done || true
  adb shell dumpsys meminfo "$pkg" > device-results/memory.txt
  grep -Ei 'SCRIPT ERROR|SHADER ERROR|Fatal signal|FATAL EXCEPTION|Godot Engine|Vulkan .*Device| E godot|[Ii]nitializ.*Vulkan|AndroidRuntime.*Error' device-results/logcat.txt | head -8 | while read -r line; do echo "::notice::$line"; done || true
  grep 'TOTAL PSS:' device-results/memory.txt | head -1 | while read -r line; do echo "::notice::$line"; done || true
}
trap report EXIT
echo "::notice::Android ABIs $(adb shell getprop ro.product.cpu.abilist)"
adb shell wm size 540x960
adb shell wm density 180
adb install candidate/VEKTRA-*-arm64.apk || { echo "::error::Installation failed"; exit 1; }
# Wait for the landscape configuration to settle before the Vulkan surface
# is created. Launch only the installed game's resolved launcher activity.
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1
sleep 5
activity=$(adb shell cmd package resolve-activity --brief "$pkg" | tail -1 | tr -d '\r')
[[ "$activity" == "$pkg/"* ]]
adb shell am start -W -n "$activity"
# First launch on SwiftShader compiles pipelines. Wait for the light
# "На трассу" button, not just for the splash activity to be alive.
menu_ready=false
for i in {1..50}; do
  sleep 5
  adb shell pidof "$pkg" >/dev/null || { echo "::error::Activity exited during boot"; exit 1; }
  adb exec-out screencap -p > device-results/menu.png
  if python3 -c 'from PIL import Image; im=Image.open("device-results/menu.png").convert("RGB"); print(im.size); assert im.width>im.height and min(im.getpixel((int(im.width*.058),int(im.height*.91))))>160'; then
    echo "::notice::Menu ready after approximately $((5*i)) seconds"
    menu_ready=true
    break
  fi
done
"$menu_ready" || { echo "::error::Timed out waiting for garage"; exit 1; }
pid=$(adb shell pidof "$pkg")
sleep 3
adb shell input tap 115 491
# Daylight sky above the centre of the road distinguishes it from the dark studio.
road_ready=false
for i in {1..32}; do
  sleep 4
  adb exec-out screencap -p > device-results/road.png
  if python3 -c 'from PIL import Image; im=Image.open("device-results/road.png").convert("RGB"); r,g,b=im.getpixel((480,90)); assert b>115 and b>r+12'; then
    road_ready=true
    break
  fi
done
"$road_ready" || { echo "::error::Highway did not appear"; exit 1; }
adb shell dumpsys SurfaceFlinger --latency-clear >/dev/null
adb shell input swipe 890 470 890 470 11000
adb exec-out screencap -p > device-results/accelerate.png
adb shell input swipe 410 205 742 215 2100
sleep 3
adb exec-out screencap -p > device-results/recenter.png
test "$pid" = "$(adb shell pidof "$pkg")"
adb shell dumpsys SurfaceFlinger --list > device-results/layers.txt
layer=$(grep -m1 "SurfaceView.*$pkg.*BLAST" device-results/layers.txt || true)
if [[ -n "$layer" ]]; then
  adb shell "dumpsys SurfaceFlinger --latency '$layer'" > device-results/times.txt
  awk '$2>0 && $2<9e18 {if (n==0) first=$2; last=$2; n++} END {if(n>8 && last>first) print "::notice::SurfaceFlinger samples",n,"FPS",(n-1)*1e9/(last-first)}' device-results/times.txt
fi
if adb logcat -d | grep -E 'SCRIPT ERROR|SHADER ERROR|FATAL EXCEPTION|Fatal signal' > device-results/errors.txt; then exit 1; fi
