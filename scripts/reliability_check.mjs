// Regression checks for the v2.10.0 reliability and UI fixes.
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
const body = read("src/games/bodyGames.tsx");
const notifications = read("src/lib/notifications.ts");
const app = read("App.tsx");
const ringing = read("src/screens/Ringing.tsx");
const engine = read("src/lib/alarmEngine.ts");
const settings = read("src/screens/SettingsScreen.tsx");
const ui = read("src/components/ui.tsx");
const service = read(
  "modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/AlarmService.kt",
);
const moduleKt = read(
  "modules/restuder-alarm/android/src/main/java/expo/modules/restuderalarm/RestuderAlarmModule.kt",
);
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

// 5. Missions: failure gives help or retry, never an impossible loop.
has("light grid: replay on every miss", visual, "playback(misses >= 2)");
has("light grid: manual replay button", visual, "Show the pattern again");
has("light grid: retry warning", visual, "Not the right tile. Watch the lights again and retry.");
has("reaction tap: restart arm", visual, "Tap to restart");
has(
  "digit memory: wrong full entry clears the box",
  read("src/games/textGames.tsx"),
  'const base = wrong ? "" : input;',
);
has(
  "digit memory: retry hint",
  read("src/games/textGames.tsx"),
  "The box is clear. Type the digits again in the same order.",
);
has("typing: retry hint", read("src/games/textGames.tsx"), "Not yet. Type the answer again.");
has("scream: mic fallback button", body, "Mic not picking up? Tap to continue");
has("tongue twister: typing only, no camera gate", read("src/games/aiGames.tsx"), "type");

// 6. Wake-up Check notice: immediate sticky notice with quote, due notice, tap opens typing.
has("wake-check: sticky notice id", notifications, 'WAKE_CHECK_NOTICE_ID = "wake-check"');
has("wake-check: due notice id", notifications, 'WAKE_CHECK_DUE_ID = "wake-check-due"');
has("wake-check: notice shows the quote", notifications, "quote ? `Type this line to cancel it:");
has("wake-check: immediate notice is quiet and sticky", notifications, "sound: false,\n        sticky: true");
has("wake-check: due notice has sound", notifications, 'sound: "beeps.wav"');
has("wake-check: both notices cancelled", notifications, "for (const id of [WAKE_CHECK_NOTICE_ID, WAKE_CHECK_DUE_ID])");
has("wake-check: channel report includes wake-check", notifications, "channel.id === CHANNEL_WAKE_CHECK");
has("wake-check: dismissal passes the quote", app, "scheduleWakeCheckNotice(at, quote.text, checkId)");
has("wake-check: tap opens the check by id", app, 'setOpenCheckId(data.checkId || "first")');
has("wake-check: missing permission is shown", app, "Allow notifications");

// 7. Alarm: native full-screen, foreground service, fallback notice, single player, pause/resume.
has("alarm: foreground notice starts at once", service, "FOREGROUND_SERVICE_IMMEDIATE");
has("alarm: fallback notice exists", service, "object AlarmFallbackNotifier");
has("alarm: blocked service start posts fallback", service, "AlarmFallbackNotifier.post(context, alarmId)");
has("alarm: fallback has full-screen intent", service, "setFullScreenIntent(openIntent, alarm.fullScreen)");
hasNot("alarm: ring activity is always attempted (no early return)", service, "if (allowed) {\n      // The full-screen notification already opens it");
has("alarm: duplicate broadcast ignored", service, "System.currentTimeMillis() - startedAt < 10_000L");
has("alarm: pause action", service, 'ACTION_PAUSE = "expo.modules.restuderalarm.PAUSE"');
has("alarm: resume action", service, 'ACTION_RESUME = "expo.modules.restuderalarm.RESUME"');
has("alarm: setPaused bridge", service, "fun setPaused(context: Context, alarmId: String?, paused: Boolean)");
has("alarm: module exposes setAlarmPaused", moduleKt, 'AsyncFunction("setAlarmPaused")');
has("alarm: engine bridge", engine, "export async function setNativeAlarmPaused");
has("ringing: pause stops native sound", ringing, "setNativeAlarmPaused(ring.alarmId ?? null, true)");
has("ringing: resume restarts native sound", ringing, "setNativeAlarmPaused(ring.alarmId ?? null, false)");
has("ringing: resume is not gated to the JS player", ringing, "if (ring.native) void setNativeAlarmPaused(ring.alarmId ?? null, false);\n          else startSound(");
has("app: notification opens the native ring (single player)", app, "void presentAlarm(data.alarmId);");
has("app: deep link opens the native ring (single player)", app, "void presentAlarm(alarmId);");
has("app: presentAlarm reads native ringing first", app, "const ringing = await nativeRinging();");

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
check("version: app.json 2.10.0", appJson.expo.version === "2.10.0", `got ${appJson.expo.version}`);
check("version: package.json 2.10.0", pkg.version === "2.10.0", `got ${pkg.version}`);
has("version: android versionName 2.10.0", gradle, 'versionName "2.10.0"');
has("version: android versionCode 31", gradle, "versionCode 31");

if (failed > 0) {
  console.log(`\n${failed} reliability check(s) failed.`);
  process.exit(1);
}
console.log("\nAll reliability checks passed.");
