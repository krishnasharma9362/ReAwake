// Regression checks for the v2.10.0 reliability and UI fixes plus v2.11.0.
// These are source checks: they run fast and guard the exact lines that the
// owner device tests depend on. Run with: node scripts/reliability_check.mjs
import { readFileSync } from "node:fs";

let failed = 0;

function read(path) {
  return readFileSync(path, "utf8").replace(/\r\n/g, "\n");
}

function check(name, pass, detail = "") {
  if (pass) {
    console.log(`PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${name}${detail ? `\n      ${detail}` : ""}`);
  }
}

function has(name, text, needle) {
  check(name, text.includes(needle), `missing: ${needle}`);
}

function hasNot(name, text, needle) {
  check(name, !text.includes(needle), `must not contain: ${needle}`);
}

const store = read("src/store.tsx");
const onboarding = read("src/screens/Onboarding.tsx");
const wheel = read("src/components/Wheel.tsx");
const soundPicker = read("src/screens/SoundPicker.tsx");
const referralCard = read("src/components/ReferralCard.tsx");
const referral = read("src/services/referral.ts");
const visual = read("src/games/visualGames.tsx");
const text = read("src/games/textGames.tsx");
const body = read("src/games/bodyGames.tsx");
const ai = read("src/games/aiGames.tsx");
const catalog = read("src/missions/catalog.ts");
const notifications = read("src/lib/notifications.ts");
const app = read("App.tsx");
const ringing = read("src/screens/Ringing.tsx");
const engine = read("src/lib/alarmEngine.ts");
const settings = read("src/screens/SettingsScreen.tsx");
const ui = read("src/components/ui.tsx");
const wakeOverlay = read("src/screens/WakeCheckOverlay.tsx");
const time = read("src/lib/time.ts");
const service = read(
  "modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/AlarmService.kt",
);
const coreKt = read(
  "modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/AlarmCore.kt",
);
const moduleKt = read(
  "modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/RestuderAlarmModule.kt",
);
const moduleManifest = read("modules/restuder-alarm/android/src/main/AndroidManifest.xml");
const mainActivity = read(
  "android/app/src/main/java/com/redevelops/rewakey/MainActivity.kt",
);
const rootGradle = read("android/build.gradle");
const verifyScript = read("scripts/verify_release_apk.sh");
const appJson = JSON.parse(read("app.json"));
const pkg = JSON.parse(read("package.json"));
const gradle = read("android/app/build.gradle");

// 1. Snooze is off on a fresh install.
check(
  "fresh install: sample alarm snooze off",
  /snoozeMin:\s*0[\s\S]{0,80}snoozeLimit:\s*0/.test(store) ||
    /snoozeLimit:\s*0[\s\S]{0,80}snoozeMin:\s*0/.test(store),
);
has("fresh install: default settings snooze off", store, "defaultSnoozeMin: 0");
has("fresh install: default settings snooze limit off", store, "defaultSnoozeLimit: 0");
has("fresh install: new alarm from onboarding snooze off", onboarding, "snoozeMin: 0");
has("fresh install: new alarm from onboarding snooze limit off", onboarding, "snoozeLimit: 0");

// 2. Looping wheels with flick and shortest path; typing stays.
has("wheel: repeated rows loop", wheel, "const repeat =");
has("wheel: normal flick deceleration", wheel, 'decelerationRate="normal"');
hasNot("wheel: no momentum clamp", wheel, "disableIntervalMomentum");
has("wheel: shortest path jump", wheel, "const nearestAbs =");
has("wheel: arrows wrap both directions", wheel, "((currentIdx + delta) % count + count) % count");
has("wheel: typing stays", wheel, "TAP THE TIME TO TYPE IT");
has("wheel: type button stays", wheel, "Type the hour and minute");

// 3. Save only schedules. Sound preview stops when the picker closes.
hasNot("save: alarm editor never starts a sound", read("src/screens/AlarmEditor.tsx"), "startSound(");
hasNot("save: alarm editor never starts a ring", read("src/screens/AlarmEditor.tsx"), "setRing(");
has("sound picker: preview stops when closed", soundPicker, "if (!visible) clearPreview();");
check(
  "sound picker: preview timeout stops the sound",
  /setTimeout\(\(\) => \{[\s\S]{0,400}stopSound\(\);[\s\S]{0,40}\}, PREVIEW_MS\)/.test(soundPicker),
);
has("save: onSave only saves and schedules", app, "saveAlarm(alarm);");

// 4. Compact referral card with tabs, own-code message, real server message.
has("referral: compact tabs", referralCard, 'testID: "referral-tab-share"');
has("referral: enter code tab", referralCard, 'testID: "referral-tab-code"');
has("referral: own code message", referralCard, "You cannot use your own code.");
has("referral: own code check before network", referralCard, "if (ownCodes.includes(");
has("referral: reads non-2xx body message", referral, "context?.json?.()");
has("referral: record error uses real message", referral, "await functionErrorMessage(error, data)");
has("rewarded pro: reads non-2xx body message", read("src/services/rewardedPro.ts"), "await functionErrorMessage(error, data)");
has("promo: reads non-2xx body message", read("src/services/promo.ts"), "await functionErrorMessage(error, data)");
has("alarm save: clamps the time into the clock range", read("src/screens/AlarmEditor.tsx"), "const time = clampTime(draft.hour, draft.minute);");

// 5. Missions: completion only at the full target, failure gives help or retry.
has("light grid: replay on every miss", visual, "playback(nextMisses >= 2)");
has("light grid: manual replay button", visual, "Show the pattern again");
has("light grid: retry warning", visual, "Not the right tile. Watch the lights again and retry.");
has("light grid: three rounds", visual, "round + 1 >= MEMORY_ROUNDS");
has("colour echo: three growing rounds", visual, "makePadSequence(memoryLength(difficulty, nextRound))");
has("colour echo: miss warning", visual, "Wrong colour. Watch the pattern again.");
has("emoji pairs: all pairs by difficulty", visual, "const count = pairCount(difficulty);");
check(
  "emoji pairs: solves only when every pair is found",
  /result\.result === "miss"[\s\S]{0,500}result\.result === "solved"[\s\S]{0,120}onSolved\(\)/.test(visual),
);
has("emoji pairs: catalog uses difficulty", catalog, 'blurb: "Find every matching emoji pair."');
has("reaction tap: restart arm", visual, "Tap to restart");
has("reaction tap: win count by difficulty", visual, "const wins = reactionWins(difficulty);");
has("number order: count by difficulty", text, "const count = numberOrderCount(difficulty);");
has("odd one out: rounds and size by difficulty", visual, "const rounds = oddOneOutRounds(difficulty);");
has("digit memory: wrong full entry clears the box", text, "setInput(\"\");\n            setWrong(true);\n            return;");
has("digit memory: retry hint", text, "The box is clear. Type the digits again in the same order.");
has("digit memory: auto hide timer", text, "setTimeout(() => setPhase(\"ask\"), 5000 + difficulty * 1000)");
has("typing: retry hint", text, "Not yet. Type the answer again.");
has("math: retry hint", text, "Not yet. Type the answer again.");
has("scramble: never shows the word in order", text, "if (mixed.join(\"\") !== pick.word) return mixed;");
has("scream: mic fallback button", body, "Mic not picking up? Tap");
has("scream: pauses the native alarm too", body, "pauseAlarm?.();");
has("ringing: passes native pause to missions", ringing, "if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, true);");
has("ringing: blocks a double solve", ringing, "if (solvedRef.current || advancingRef.current) return;");
has("tongue twister: typing only, no camera gate", ai, "No camera is used");
hasNot("ai missions: no camera permission gate", ai, "CameraGate");
has("ai missions: target honoured", ai, "const reps = aiRepTarget(target);");
has("body targets: user target or default", read("src/lib/gameLogic.ts"), "export function shakeTarget(target: number | undefined): number");

// 6. Wake-up Check: full-screen, loops until the quote is typed.
has("wake-check: sticky notice id", notifications, 'WAKE_CHECK_NOTICE_ID = "wake-check"');
has("wake-check: due notice id", notifications, 'WAKE_CHECK_DUE_ID = "wake-check-due"');
has("wake-check: notice shows the quote", notifications, "quote ? `Type this line to cancel it:");
has("wake-check: immediate notice is quiet and sticky", notifications, "sound: false,\n        sticky: true");
has("wake-check: due notice has sound", notifications, 'sound: "beeps.wav"');
has("wake-check: both notices cancelled", notifications, "for (const id of [WAKE_CHECK_NOTICE_ID, WAKE_CHECK_DUE_ID])");
has("wake-check: channel report includes wake-check", notifications, "channel.id === CHANNEL_WAKE_CHECK");
has("wake-check: dismissal passes the quote", app, "scheduleWakeCheckNotice(at, quote.text, checkId, !nativeScheduled)");
has("wake-check: tap opens the check by id", app, 'setOpenCheckId(data.checkId || "first")');
has("wake-check: missing permission is shown", app, "Allow notifications");
has("wake-check: native exact schedule", moduleKt, 'AsyncFunction("scheduleWakeCheck")');
has("wake-check: native cancel", moduleKt, 'AsyncFunction("cancelWakeCheck")');
has("wake-check: native receiver in manifest", moduleManifest, 'android:name=".WakeCheckReceiver"');
has("wake-check: receiver starts the ring", service, "AlarmService.ringWakeCheck(context, id)");
has("wake-check: ring service path", service, 'val wakeId = intent?.getStringExtra("wakeCheckId")');
has("wake-check: full-screen + looping media", coreKt, "fun WakeCheck.toRingAlarm()");
has("wake-check: open URL for overlay", service, '"rewakey://wake-check/"');
has("wake-check: app deep link opens the overlay", app, "rewakey:\\/\\/wake-check\\/");
has("wake-check: ringing poll opens the overlay", app, "setOpenCheckId(ringing.wakeCheckId)");
has("wake-check: overlay loops the sound", wakeOverlay, "startSound(check.ring.sound, false, true)");
hasNot("wake-check: no 120 s auto expiry", wakeOverlay, "CHECK_SECONDS");
hasNot("wake-check: no hidden expiry button", wakeOverlay, "onExpired");
has("wake-check: only a full quote passes", wakeOverlay, "quotesMatch(text, quote.text)");
has("wake-check: awake cancels the native ring", app, "if (checkId) void cancelNativeWakeCheck(checkId);");

// 7. Alarm: native full-screen always, permission guidance, early guard, ring log.
has("alarm: foreground notice starts at once", service, "FOREGROUND_SERVICE_IMMEDIATE");
has("alarm: fallback notice exists", service, "object AlarmFallbackNotifier");
has("alarm: blocked service start posts fallback", service, "AlarmFallbackNotifier.post(context, alarmId)");
has("alarm: ring notice full-screen is always on", service, ".setFullScreenIntent(openIntent, true)");
hasNot("alarm: ring notice does not follow a saved switch", service, ".setFullScreenIntent(openIntent, alarm.fullScreen)");
has("alarm: engine payload forces full-screen", engine, "fullScreen: true,");
has("alarm: direct ring activity returns a result", service, "private fun openRingActivity(alarm: NativeAlarm): Boolean");
has("alarm: ring log recorded", service, "logRing(alarm, wakeCheckId, activityStarted, false)");
has("alarm: ring log on Reliability", settings, "Last ring attempts");
has("alarm: ring log in native status", moduleKt, 'result.put("ringLog", store.ringLog())');
has("alarm: main activity re-applies lock flags", mainActivity, "override fun onNewIntent");
has("alarm: save warns when full-screen access is off", app, "Full-screen alarm is off.");
has("alarm: full-screen permission screen exists", moduleKt, "ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT");
has("alarm: setup shows full-screen always on", read("src/screens/AlarmSetup.tsx"), "Always on");
hasNot("alarm: no editable full-screen switch in behaviour", settings, "onChange={(ringFullScreen) => onSettings({ ringFullScreen })}");
has("alarm: duplicate broadcast ignored", service, "System.currentTimeMillis() - startedAt < 10_000L");
has("alarm: receiver refuses to ring early", service, "expected > now + 500L");
has("alarm: wake check refuses to ring early", service, "check.at > now + 500L");
has("alarm: save time stays strictly in the future", time, "if (candidate.getTime() <= from.getTime()) continue;");
has("alarm: new alarm adds 5 minutes through Date", store, "new Date(now.getTime() + 5 * 60_000)");
has("alarm: pause action", service, 'ACTION_PAUSE = "expo.modules.restuderalarm.PAUSE"');
has("alarm: resume action", service, 'ACTION_RESUME = "expo.modules.restuderalarm.RESUME"');
has("alarm: setPaused bridge", service, "fun setPaused(context: Context, alarmId: String?, paused: Boolean)");
has("alarm: module exposes setAlarmPaused", moduleKt, 'AsyncFunction("setAlarmPaused")');
has("alarm: engine bridge", engine, "export async function setNativeAlarmPaused");
has("ringing: pause stops native sound", ringing, "setNativeAlarmPaused(ring.alarmId ?? null, true)");
has("ringing: resume restarts native sound", ringing, "setNativeAlarmPaused(ring.alarmId ?? null, false)");
has("ringing: snooze limit uses the native count", ringing, "Math.max(snoozeUsed, ring.snoozes ?? 0)");
has("app: notification opens the native ring (single player)", app, "void presentAlarm(data.alarmId);");
has("app: deep link opens the native ring (single player)", app, "void presentAlarm(alarmId);");
has("app: presentAlarm reads native ringing first", app, "const ringing = await nativeRinging();");
has("app: presentAlarm restores the snooze count", app, "setSnoozeUsed(ringing.snoozeCount ?? 0);");
has("app: native sync includes wake check fields", app, "-${alarm.wakeCheck}-${alarm.checkDelay}");
has("boot: wake checks restored", service, "AlarmScheduler.rescheduleWakeChecks(context, store)");

// 8. Settings rows: one grid, icon box 40 under the avatar column.
has("settings: row pad 16", settings, "const ROW_PAD = 16;");
has("settings: icon box 40", settings, "const ICON_BOX = 40;");
has("settings: row gap 12", settings, "const ROW_GAP = 12;");
has("settings: chevron column fixed width", settings, "<View style={{ width: 16, alignItems: \"center\", justifyContent: \"center\" }}>");
has("settings: all LinkRow on the grid", settings, "paddingHorizontal: ROW_PAD,");
hasNot("settings: no 32px settings icon left", settings, "width: 32,\n          height: 32,");
has("settings: dividers inset", settings, "<Divider inset />");
has("ui: divider inset prop", ui, "export function Divider({ inset }: { inset?: boolean })");

// 9. Version is bumped everywhere.
check("version: app.json 2.11.1", appJson.expo.version === "2.11.1", `got ${appJson.expo.version}`);
check("version: package.json 2.11.1", pkg.version === "2.11.1", `got ${pkg.version}`);
has("version: android versionName 2.11.1", gradle, 'versionName "2.11.1"');
has("version: android versionCode 33", gradle, "versionCode 33");

// 10. Installable APK: released SDK, v1+v2+v3 signature, checked in the build.
has("install: compileSdk 36 override", rootGradle, "compileSdkVersion = 36");
has("install: buildTools 36", rootGradle, 'buildToolsVersion = "36.0.0"');
has("install: release signs v1+v2+v3", gradle, "enableV3Signing true");
has("install: verify checks compileSdk <= targetSdk", verifyScript, "COMPILE_SDK");
has("install: verify checks v1, v2 and v3 schemes", verifyScript, "for SCHEME in v1 v2 v3");
has("install: verify checks zip integrity", verifyScript, 'unzip -t "$APK"');
has("install: verify checks 16 KB zipalign", verifyScript, '"$ZIPALIGN" -c -P 16 4');

if (failed > 0) {
  console.log(`\n${failed} reliability check(s) failed.`);
  process.exit(1);
}
console.log("\nAll reliability checks passed.");
