#!/usr/bin/env bash
# Fail the build when the release APK cannot start without Metro.
#
# A release APK must carry the Hermes JS bundle at assets/index.android.bundle.
# A debug APK does not, and it shows the red screen
# "Unable to load script. Make sure you're running Metro...".
#
# Usage: scripts/verify_release_apk.sh <apk> <expected versionName> <expected versionCode>
set -euo pipefail

APK="${1:?usage: verify_release_apk.sh <apk> <versionName> <versionCode>}"
EXPECTED_VERSION="${2:?missing expected versionName}"
EXPECTED_CODE="${3:?missing expected versionCode}"

BUNDLE="assets/index.android.bundle"
MIN_BYTES=1000000 # 1 MB: the ReWakey bundle is about 2.7 MB.

if [ ! -f "$APK" ]; then
  echo "FAIL: APK not found: $APK"
  exit 1
fi

# A damaged ZIP installs as "package appears to be invalid" on the phone.
if ! unzip -t "$APK" >/dev/null; then
  echo "FAIL: $APK is not a complete ZIP file."
  exit 1
fi

LISTING="$(unzip -l "$APK")"
BUNDLE_LINE="$(printf '%s\n' "$LISTING" | awk -v f="$BUNDLE" '$4 == f')"
if [ -z "$BUNDLE_LINE" ]; then
  echo "FAIL: $APK has no $BUNDLE. This APK needs Metro and is not a release build."
  exit 1
fi

BUNDLE_BYTES="$(printf '%s\n' "$BUNDLE_LINE" | awk '{print $1}')"
if [ "$BUNDLE_BYTES" -lt "$MIN_BYTES" ]; then
  echo "FAIL: $BUNDLE is only $BUNDLE_BYTES bytes (expected at least $MIN_BYTES)."
  exit 1
fi

# Hermes bytecode starts with c61fbc03c103191f. Plain JS would start with text.
TMP_BUNDLE="$(mktemp)"
trap 'rm -f "$TMP_BUNDLE"' EXIT
unzip -p "$APK" "$BUNDLE" > "$TMP_BUNDLE"
MAGIC="$(od -An -tx1 -N8 "$TMP_BUNDLE" | tr -d ' \n')"
UNPACKED_BYTES="$(wc -c < "$TMP_BUNDLE")"
if [ "$UNPACKED_BYTES" -lt "$MIN_BYTES" ]; then
  echo "FAIL: $BUNDLE unpacks to only $UNPACKED_BYTES bytes."
  exit 1
fi
if [ "$MAGIC" != "c61fbc03c103191f" ]; then
  echo "FAIL: $BUNDLE is not Hermes bytecode (first bytes: $MAGIC)."
  exit 1
fi

# The APK must report the same version as app.json, and it must not be debuggable.
AAPT2="$(find "${ANDROID_HOME:-/usr/local/lib/android/sdk}/build-tools" -name aapt2 | sort | tail -1)"
if [ -z "$AAPT2" ]; then
  echo "FAIL: aapt2 not found under ANDROID_HOME."
  exit 1
fi
BADGING="$("$AAPT2" dump badging "$APK")"
case "$BADGING" in
  *"versionCode='$EXPECTED_CODE'"*) ;;
  *)
    echo "FAIL: APK versionCode does not match app.json ($EXPECTED_CODE)."
    printf '%s\n' "$BADGING" | head -2
    exit 1
    ;;
esac
case "$BADGING" in
  *"versionName='$EXPECTED_VERSION'"*) ;;
  *)
    echo "FAIL: APK versionName does not match app.json ($EXPECTED_VERSION)."
    printf '%s\n' "$BADGING" | head -2
    exit 1
    ;;
esac
if printf '%s\n' "$BADGING" | grep -q '^application-debuggable'; then
  echo "FAIL: APK is debuggable. Publish a release build, not a debug build."
  exit 1
fi

# Some phone installers reject an APK whose compileSdk / platformBuildVersionCode
# is higher than the phone's API level ("package appears to be invalid").
# Keep compileSdk <= targetSdk so the manifest never carries a preview SDK level.
COMPILE_SDK="$(printf '%s\n' "$BADGING" | sed -n "s/.*compileSdkVersion='\([0-9]*\)'.*/\1/p" | head -1)"
TARGET_SDK="$(printf '%s\n' "$BADGING" | sed -n "s/^targetSdkVersion:'\([0-9]*\)'.*/\1/p" | head -1)"
if [ -z "$COMPILE_SDK" ] || [ -z "$TARGET_SDK" ] || [ "$COMPILE_SDK" -gt "$TARGET_SDK" ]; then
  echo "FAIL: compileSdkVersion ($COMPILE_SDK) is higher than targetSdkVersion ($TARGET_SDK)."
  printf '%s\n' "$BADGING" | head -1
  exit 1
fi
echo "OK: compileSdkVersion $COMPILE_SDK <= targetSdkVersion $TARGET_SDK."

# The APK must be signed with the fixed sideload key, or updates fail to install.
APKSIGNER="$(find "${ANDROID_HOME:-/usr/local/lib/android/sdk}/build-tools" -name apksigner | sort | tail -1)"
if [ -z "$APKSIGNER" ]; then
  echo "FAIL: apksigner not found under ANDROID_HOME."
  exit 1
fi
EXPECTED_CERT="abaebf6ba1db92b8e8fd9add8c5ed1a943b76fc58a896b1b8bf6ba16b0bb1ea8"
SIGNED="$("$APKSIGNER" verify --min-sdk-version 23 --print-certs "$APK" 2>&1)" || {
  echo "FAIL: apksigner rejected $APK:"
  printf '%s\n' "$SIGNED"
  exit 1
}
for SCHEME in v1 v2 v3; do
  case "$SIGNED" in
    *"Verified using $SCHEME scheme"*": true"*) ;;
    *)
      echo "FAIL: APK is not signed with the $SCHEME scheme. Some phone installers reject it."
      printf '%s\n' "$SIGNED" | grep 'Verified using'
      exit 1
      ;;
  esac
done
echo "OK: APK is signed with the v1, v2 and v3 schemes."
CERT="$(printf '%s\n' "$SIGNED" | grep -i 'SHA-256 digest' | head -1 | sed 's/.*digest:[[:space:]]*//' | tr 'A-F' 'a-f' | tr -d ' :[:space:]')"
if [ "$CERT" != "$EXPECTED_CERT" ]; then
  echo "FAIL: APK is signed with the wrong key ($CERT). Android will reject updates."
  printf '%s\n' "$SIGNED" | head -20
  exit 1
fi
echo "OK: APK is signed with the ReWakey sideload key ($CERT)."
printf '%s\n' "$SIGNED" | grep -E "Verified using v[123] scheme" || true

# Uncompressed native libraries must be page aligned (4 KB and 16 KB pages).
ZIPALIGN="$(find "${ANDROID_HOME:-/usr/local/lib/android/sdk}/build-tools" -name zipalign | sort | tail -1)"
if [ -z "$ZIPALIGN" ]; then
  echo "FAIL: zipalign not found under ANDROID_HOME."
  exit 1
fi
if ! "$ZIPALIGN" -c -P 16 4 "$APK" >/dev/null; then
  echo "FAIL: APK is not zipaligned for 4 KB and 16 KB pages."
  exit 1
fi
echo "OK: APK is zipaligned (4 KB and 16 KB)."

echo "OK: $APK is self-contained."
echo "  file: $APK"
echo "  $BUNDLE: $BUNDLE_BYTES bytes, Hermes bytecode"
echo "  versionName: $EXPECTED_VERSION, versionCode: $EXPECTED_CODE, not debuggable"
