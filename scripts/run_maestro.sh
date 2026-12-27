#!/usr/bin/env bash
# Run the Maestro flows on the booted emulator and keep every trace.
# Called as one line from the android-emulator-runner step, because that
# runner executes each line in its own shell.
set -uo pipefail

APK="${1:?usage: run_maestro.sh <apk>}"
export PATH="$HOME/.maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1

mkdir -p screenshots maestro-report
adb install -r "$APK"
# A slow emulator can raise a launcher ANR dialog over the app. Hide system
# error dialogs so they never cover the screen under test.
adb shell settings put global hide_error_dialogs 1
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0

# Keep a short video of the run. Android caps one recording at 180 seconds.
adb shell screenrecord --bit-rate 4000000 --size 720x1280 --time-limit 180 \
  /sdcard/maestro-run.mp4 &
REC=$!

maestro test .maestro/flows \
  --format junit \
  --output maestro-report/junit.xml \
  --test-output-dir maestro-report/artifacts \
  2>&1 | tee maestro-report/maestro.log
STATUS=${PIPESTATUS[0]}

sleep 2
kill "$REC" 2>/dev/null || true
adb pull /sdcard/maestro-run.mp4 maestro-report/screen-recording.mp4 || true
adb logcat -d > maestro-report/logcat.txt || true
adb shell dumpsys activity activities > maestro-report/activities.txt || true

node scripts/maestro_summary.mjs maestro-report/junit.xml || true
if [ -n "${GITHUB_STEP_SUMMARY:-}" ]; then
  node scripts/maestro_summary.mjs maestro-report/junit.xml >> "$GITHUB_STEP_SUMMARY" || true
fi

exit "$STATUS"
