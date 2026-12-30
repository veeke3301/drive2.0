#!/usr/bin/env bash
set -euo pipefail
adb install motion-test.apk
adb shell monkey -p com.veeke3301.motiontest -c android.intent.category.LAUNCHER 1
for i in {1..48}; do
  sleep 3
  adb logcat -d > motion.log
  if grep -Eq 'Driving checks failed:|SCRIPT ERROR|Fatal signal|FATAL EXCEPTION' motion.log; then break; fi
done
grep -Ei 'Godot Engine|Vulkan .*Device|Speed at 4s|motion CPU|Driving checks failed:|SCRIPT ERROR|Fatal signal|FATAL EXCEPTION| E godot' motion.log | tail -15 | while read -r line; do echo "::notice::$line"; done
grep -q 'Driving checks failed: 0' motion.log
grep -q 'motion CPU' motion.log
if grep -qE 'SCRIPT ERROR|Fatal signal|FATAL EXCEPTION' motion.log; then exit 1; fi
