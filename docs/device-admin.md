# Device Admin uninstall protection (ReWakey)

## What it does
- When enabled in Settings, ReWakey requests Android Device Admin.
- While active, Android blocks uninstall until the user disables it in ReWakey Settings (or via Android settings).

## Client flow
- Settings toggle calls `requestDeviceAdmin()` from `src/lib/deviceAdmin.ts`.
- It polls `isDeviceAdmin()` for up to 10 seconds and only sets the toggle true when activation is confirmed.
- Disable calls `disableDeviceAdmin()` and sets the toggle false.

## Native module
- `DeviceAdminModule` (name `DeviceAdmin`) exposes `isDeviceAdmin`, `requestDeviceAdmin`, `disableDeviceAdmin`.
- `DeviceAdminReceiver` is declared in `AndroidManifest.xml`.

## Owner device test steps
1. Install the release APK on a test device.
2. Open ReWakey → Settings → "Device protection (optional)".
3. Turn on "Uninstall protection".
4. Confirm the system Device Admin dialog; the toggle should turn on only after approval.
5. Try to uninstall ReWakey from Android settings; uninstall should be blocked while active.
6. Return to ReWakey Settings and turn the toggle off; confirm removal dialog.
7. Uninstall should now succeed.

## Limits
- Does not stop a powered-off phone, safe mode, force-stop by the owner, or deactivating Device Admin.
- Not verified in this environment (no device/emulator).
