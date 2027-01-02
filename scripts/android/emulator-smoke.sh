#!/usr/bin/env bash
set -euo pipefail
APP_ID="com.blissinnovation.wordconnect"
APK="android/app/build/outputs/apk/debug/app-debug.apk"
timeout 20s adb logcat -c
timeout 180s adb install -r "$APK"
timeout 60s adb shell monkey -p "$APP_ID" 1
APP_PID=""
APP_RESUMED=""
# Poll for the resumed Activity because hosted Android emulators can be slow.
for attempt in $(seq 1 30); do
  APP_PID="$(timeout 10s adb shell pidof "$APP_ID" | tr -d '\r' || true)"
  if [ -n "$APP_PID" ] && timeout 15s adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" | grep -q "$APP_ID"; then
    APP_RESUMED="yes"
    break
  fi
  sleep 2
done
if [ -z "$APP_PID" ] || [ -z "$APP_RESUMED" ]; then
  timeout 20s adb logcat -d -t 3000 -s AndroidRuntime:E ActivityManager:E DEBUG:E chromium:E Capacitor/Console:E
  timeout 20s adb shell dumpsys activity activities | tail -n 100
  exit 1
fi
if timeout 20s adb logcat -d --pid="$APP_PID" -t 3000 | grep -E "FATAL EXCEPTION|Fatal signal"; then
  echo "App process crash detected"
  exit 1
fi
if timeout 20s adb logcat -d -t 3000 -s ActivityManager:E | grep -F "ANR in $APP_ID"; then
  echo "App ANR detected"
  exit 1
fi
