# Known issues and limits

These are facts from the source and from this handover environment. They are not guesses about user behaviour.

## Build and release

1. **No release keystore in the repository.** The generated release build uses the debug signing key. This is installable for testing but not acceptable for Google Play. The original release keystore was not available when this handover was made. Create a new keystore and configure release signing before publishing. Old installs signed with another key cannot be upgraded in place.
2. **The new package id starts with empty app data.** The package changed from `com.restuder.alarm` to `com.redevelops.rewakey`. Android gives a new package its own data folder, so data saved by an old Restuder Alarm install is not visible to ReWakey. The storage keys were kept unchanged (`restuder.state.v4`, `restuder_alarm_engine`) so a future import or a same-package build can still read them. No automatic migration is implemented.
3. **No real-device verification in this environment.** No Android phone or emulator was available. TypeScript and the content check were run; one release APK was built earlier. Runtime behaviour (alarms, missions, audio, sensors, permissions) is not proven here.
4. **No automated test suite and no lint config.** `package.json` has no test or lint script. Only `tsc` and `scripts/check_content.mjs` are available.
5. **`android/` is generated but included.** It must be regenerated with `npx expo prebuild --platform android --clean` after config changes. Hand edits to `android/` can be lost.
6. **`PROJECT_HANDOFF.md` and `BUILD.md` are stale.** They describe version 1.7.0 and say no `android/` folder exists. Use `HANDOVER.md` and the current docs.

## Billing and Pro

7. **Google Play Billing is not configured.** `src/lib/billing.ts` reports `unconfigured`. No price is shown and no payment can be taken. Missing: a billing library, three Play Console product ids, a licence test account, and a purchase verification endpoint.
8. **Test Pro unlock is active in this build.** `expo.extra.buildChannel` is `"test"`. The developer card and code `1` must be removed from store builds by setting it to `"production"`.
9. **Promo codes need a backend.** Without `PROMO_API_URL`, only the test code `1` works, and only in the test channel.
10. **Purchase verification has no server.** `VERIFY_URL` is empty. Never trust a client-side purchase result.

## Alarm engine

11. **Exact alarms can be denied.** Without `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`, Android may ring late. The app records and shows this.
12. **OEM battery managers can stop the service.** Some phones kill background services even with a foreground notification. The app opens the right settings screen but cannot override the OEM.
13. **Full-screen intent can be denied on Android 14+.** The ring then shows as a high-priority notification instead.
14. **Volume-key blocking is foreground-only.** The Home button and uninstall cannot be blocked by a normal app.
15. **Volume boost can fail.** Some devices lock the media stream. In-app gain still works.
16. **Custom sounds depend on `file://` access.** If the file is moved, permission is lost, or the provider clears it, the engine falls back to a bundled sound.
17. **Alarm audio uses the media stream only.** If media volume is zero, the alarm is silent. This is by design but surprises users who expect the alarm stream.
18. **Reboot rescheduling depends on `BOOT_COMPLETED`.** Some OEMs delay or block it.

## App behaviour

19. **Account and leaderboard are local only.** Sign-in is a demo (`LoginScreen.tsx`), not real authentication. The leaderboard has no server and shows this phone only.
20. **No iOS native project.** `app.json` has an iOS bundle id, but there is no `ios/` folder, no iOS build and no iOS testing.
21. **Web is a preview only.** The native alarm engine, sensors and some audio paths do not exist on web.
22. **Stale IDs can break UI.** Mission and sound ids are not fully validated on load. Renaming an id can leave an old saved reference. The content check catches catalog mismatches, not saved user data.
23. **Whole-state writes.** Every change rewrites the full JSON blob in AsyncStorage. There is no debounce or size limit. Large histories are capped (90 wake logs, 400 focus entries) but the write cost grows with the state.
24. **No localisation.** All text is English and lives in the source.
25. **Large APK.** The universal APK is about 83 MB because it includes three ABIs and many audio assets.
26. **Test-only strings ship in the test APK.** They are removed only by a production-channel build, not by minification.
27. **Old build docs contain old links and claims.** Do not use the 1.7.0 build links as current artefacts.
