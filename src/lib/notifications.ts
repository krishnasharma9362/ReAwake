import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import type { Alarm, ClassEntry, Settings, TimerState } from "../types";
import { alarmTime, nextOccurrence, pad } from "./time";
import { notifySoundFile, soundInfo } from "./sounds";

const enabled = Platform.OS !== "web";

/**
 * One fixed identifier for the "timer is running" notice. A new notice with
 * the same identifier replaces the old one, so the panel never fills up.
 */
export const TIMER_NOTICE_ID = "restuder-timer-running";

/** Reminder channels. Each one can be managed in Android settings. */
const CHANNEL_UPCOMING = "reminders-upcoming";
const CHANNEL_BEDTIME = "reminders-bedtime";
const CHANNEL_CLASS = "reminders-class";
const CHANNEL_TIMER = "timer";
const CHANNEL_TIMER_END = "timer-end";
const CHANNEL_WAKE_CHECK = "wake-check";

/** Minutes before the next alarm that the reminder can arrive. */
const UPCOMING_MINUTES = 30;

/**
 * The stopwatch for a running timer and the reminders are ordinary
 * notifications. The alarm itself is a native Android alarm, so it does not
 * depend on this file or on the app being open.
 */
export function setupNotifications(): void {
  if (!enabled) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!enabled) return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  } catch {
    return false;
  }
}

/** The sound file a reminder channel uses. Android keeps the channel sound. */
function toneFile(tone: Settings["notifyTone"]): string {
  const info = soundInfo(tone);
  if (info.category === "Gentle" || info.category === "Nature" || info.category === "Study") {
    return "dawn.wav";
  }
  if (info.category === "Classic" || info.category === "Extreme") return "beeps.wav";
  return notifySoundFile(tone);
}

async function prepareChannels(tone: string): Promise<void> {
  if (Platform.OS !== "android") return;
  const base = {
    sound: tone,
    enableVibrate: true,
    vibrationPattern: [0, 250, 200, 250],
    showBadge: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  };
  await Notifications.setNotificationChannelAsync(CHANNEL_UPCOMING, {
    ...base,
    name: "Alarm reminder",
    description: "A short reminder before your next alarm.",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL_BEDTIME, {
    ...base,
    name: "Bedtime reminder",
    description: "A quiet nudge at bedtime. You choose the time.",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL_CLASS, {
    ...base,
    name: "School timetable",
    description: "A reminder before a class on your timetable.",
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL_TIMER_END, {
    ...base,
    name: "Focus timer finished",
    description: "One notice when a focus block ends.",
    importance: Notifications.AndroidImportance.HIGH,
  });
  // Quiet channel for the running timer. It must never sound like an alarm.
  await Notifications.setNotificationChannelAsync(CHANNEL_WAKE_CHECK, {
    ...base,
    name: "Wake-up Check",
    description: "A check some minutes after an alarm.",
    importance: Notifications.AndroidImportance.HIGH,
  });
  // Quiet channel for the running timer. It must never sound like an alarm.
  await Notifications.setNotificationChannelAsync(CHANNEL_TIMER, {
    name: "Focus timer running",
    importance: Notifications.AndroidImportance.LOW,
    sound: null,
    enableVibrate: false,
    showBadge: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

/** The channel ids this app owns, for the diagnostics screen. */
export function reminderChannelIds(): string[] {
  return [CHANNEL_UPCOMING, CHANNEL_BEDTIME, CHANNEL_CLASS, CHANNEL_TIMER_END, CHANNEL_TIMER, CHANNEL_WAKE_CHECK];
}

/** Channel states, so the app can say when Android muted one of them. */
export async function channelReport(): Promise<
  { id: string; name: string; importance: number; blocked: boolean }[]
> {
  if (Platform.OS !== "android") return [];
  try {
    const channels = await Notifications.getNotificationChannelsAsync();
    return channels
      .filter(
        (channel) =>
          channel.id.startsWith("reminders-") ||
          channel.id.startsWith("timer") ||
          channel.id === CHANNEL_WAKE_CHECK,
      )
      .map((channel) => ({
        id: channel.id,
        name: channel.name ?? channel.id,
        importance: Number(channel.importance ?? 0),
        blocked: Number(channel.importance ?? 0) === 0,
      }));
  } catch {
    return [];
  }
}

function nextClassReminder(entry: ClassEntry, from: Date): Date | null {
  if (!entry.enabled) return null;
  for (let offset = 0; offset <= 7; offset += 1) {
    const start = new Date(from);
    start.setDate(from.getDate() + offset);
    start.setHours(entry.hour, entry.minute, 0, 0);
    if (start.getDay() !== entry.day) continue;
    const at = new Date(start.getTime() - entry.remindBefore * 60_000);
    if (at.getTime() > from.getTime()) return at;
  }
  return null;
}

function clockAt(ms: number): string {
  const at = new Date(ms);
  return `${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** Remove the running-timer notice from the panel. */
export async function dismissTimerNotice(): Promise<void> {
  if (!enabled) return;
  try {
    await Notifications.dismissNotificationAsync(TIMER_NOTICE_ID);
  } catch {
    // Nothing to remove.
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(TIMER_NOTICE_ID);
  } catch {
    // Nothing to cancel.
  }
}

/** Shows the timer in the phone panel while it runs, quietly. */
async function showTimerNotice(title: string, body: string): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: TIMER_NOTICE_ID,
    content: {
      title,
      body,
      sound: false,
      priority: Notifications.AndroidNotificationPriority.LOW as string,
      sticky: true,
      autoDismiss: false,
      color: "#E3B368",
      data: { timerNotice: true },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(Date.now() + 700),
      channelId: CHANNEL_TIMER,
    },
  });
}

/** Keep the panel notice in step with the timer: running, paused or off. */
async function syncTimerNotice(timer: TimerState, focus: boolean): Promise<void> {
  await dismissTimerNotice();
  if (!focus) return;
  const phase =
    timer.phase === "rest"
      ? timer.breakKind === "long"
        ? "Long break"
        : timer.breakKind === "manual"
          ? "Manual break"
          : "Short break"
      : "Focus";
  if (timer.endsAt === null) {
    if (timer.pausedLeft === null) return;
    await showTimerNotice(
      `${phase} paused · ${Math.ceil(timer.pausedLeft / 60_000)} min left`,
      "Resume the timer in ReWakey Alarm when you are ready.",
    );
    return;
  }
  await showTimerNotice(
    `${phase} timer · ends ${clockAt(timer.endsAt)}`,
    timer.phase === "rest"
      ? "The focus timer continues when this break ends."
      : "ReWakey Alarm keeps the timer running when the app is closed.",
  );
}

/**
 * Keeps the reminders in step with the alarms, the timetable and the focus
 * timer. It runs on every change, so old reminders never pile up.
 */
let queue: Promise<void> = Promise.resolve();

export function syncNotifications(
  alarms: Alarm[],
  classes: ClassEntry[],
  timer: TimerState,
  settings: Settings,
): Promise<void> {
  queue = queue.then(() => runSync(alarms, classes, timer, settings)).catch(() => undefined);
  return queue;
}

async function runSync(
  alarms: Alarm[],
  classes: ClassEntry[],
  timer: TimerState,
  settings: Settings,
): Promise<void> {
  if (!enabled) return;
  try {
    // Cancel only the notices this file owns. A planned Wake-up Check notice
    // must survive an alarm or timer change.
    const planned = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
    await Promise.all(
      planned
        .filter((item) => /^(upcoming:|bedtime$|class:|timer-end:)/.test(item.identifier))
        .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => undefined)),
    );
    const granted = await requestNotificationPermission();
    if (!granted) return;
    const tone = toneFile(settings.notifyTone);
    await prepareChannels(tone);

    const now = new Date();
    const upcoming = alarms
      .filter((alarm) => alarm.enabled)
      .map((alarm) => ({ alarm, at: nextOccurrence(alarm, now) }))
      .filter((item): item is { alarm: Alarm; at: Date } => Boolean(item.at))
      .sort((a, b) => a.at.getTime() - b.at.getTime());

    if (settings.notifyUpcoming && upcoming.length > 0) {
      const next = upcoming[0];
      const remindAt = next.at.getTime() - UPCOMING_MINUTES * 60_000;
      if (remindAt > Date.now() + 60_000) {
        await Notifications.scheduleNotificationAsync({
          identifier: `upcoming:${next.alarm.id}:${next.at.getTime()}`,
          content: {
            title: `Alarm in ${UPCOMING_MINUTES} min`,
            body: `${alarmTime(next.alarm)} · ${next.alarm.label || "Alarm"} is next. Get your things ready.`,
            sound: tone,
            data: { alarmId: next.alarm.id, upcoming: true },
            priority: Notifications.AndroidNotificationPriority.DEFAULT as string,
            color: "#E3B368",
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(remindAt),
            channelId: CHANNEL_UPCOMING,
          },
        });
      }
    }

    if (settings.notifyBedtime) {
      await Notifications.cancelScheduledNotificationAsync("bedtime").catch(() => undefined);
      await Notifications.scheduleNotificationAsync({
        identifier: "bedtime",
        content: {
          title: "Bedtime",
          body: "Wind down now. Your alarm is set and Android will ring it.",
          sound: tone,
          data: { bedtime: true },
          priority: Notifications.AndroidNotificationPriority.DEFAULT as string,
          color: "#E3B368",
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: settings.bedtimeHour,
          minute: settings.bedtimeMinute,
          channelId: CHANNEL_BEDTIME,
        },
      });
    }

    if (settings.notifyTimetable) {
      for (const entry of classes.slice(0, 40)) {
        const at = nextClassReminder(entry, now);
        if (!at) continue;
        await Notifications.scheduleNotificationAsync({
          identifier: `class:${entry.id}:${at.getTime()}`,
          content: {
            title: `${entry.subject || "Class"} at ${alarmTime({ hour: entry.hour, minute: entry.minute } as Alarm)}`,
            body:
              entry.remindBefore > 0
                ? `Starts in ${entry.remindBefore} min${entry.room ? ` · Room ${entry.room}` : ""}`
                : `Class starts now${entry.room ? ` · Room ${entry.room}` : ""}`,
            sound: tone,
            priority: Notifications.AndroidNotificationPriority.HIGH as string,
            data: { classId: entry.id },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: at,
            channelId: CHANNEL_CLASS,
          },
        });
      }
    }

    await syncTimerNotice(timer, settings.notifyFocus);
    if (settings.notifyFocus && timer.endsAt !== null && timer.endsAt > Date.now()) {
      await Notifications.scheduleNotificationAsync({
        identifier: `timer-end:${timer.endsAt}`,
        content: {
          title:
            timer.phase === "rest"
              ? "Break finished · ReWakey Alarm"
              : "Focus block finished · ReWakey Alarm",
          body:
            timer.phase === "rest"
              ? "Your break is over. The focus timer starts again with the time you saved."
              : "Your focus block is done. The next break is ready when you are.",
          sound: "beeps.wav",
          data: { timerEnd: true, phase: timer.phase },
          priority: Notifications.AndroidNotificationPriority.HIGH as string,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(timer.endsAt),
          channelId: CHANNEL_TIMER_END,
        },
      });
    }
  } catch {
    // Reminders are optional. The native alarm still rings.
  }
}

/** Fires one reminder after a short delay so a closed app can be checked. */
export async function sendTestNotification(delaySeconds: number): Promise<boolean> {
  if (!enabled) return false;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
    await prepareChannels("dawn.wav");
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "ReWakey Alarm · test reminder",
        body: "Reminder notices work. The alarm itself uses the native alarm engine.",
        sound: "dawn.wav",
        data: { test: true },
        priority: Notifications.AndroidNotificationPriority.DEFAULT as string,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: delaySeconds,
        repeats: false,
        channelId: CHANNEL_UPCOMING,
      },
    });
    return true;
  } catch {
    return false;
  }
}

/** Identifiers this app owns for the Wake-up Check notices. */
export const WAKE_CHECK_NOTICE_ID = "wake-check";
export const WAKE_CHECK_DUE_ID = "wake-check-due";

/**
 * After an alarm is dismissed, a Wake-up Check is set for a few minutes later.
 *
 * Two notices are posted:
 * 1. A quiet, sticky notice in the notification bar right away. It shows the
 *    quote. Tap it to open the typing screen and pre-complete or cancel the
 *    check before it is due.
 * 2. A notice with sound at the check time, so a locked phone still warns.
 *
 * Both open the same typing screen. Without the first notice the user had no
 * way to see or pre-complete the check until the alarm-like check fired.
 */
export async function scheduleWakeCheckNotice(
  at: number,
  quote: string,
  checkId?: string,
  withDue = true,
): Promise<boolean> {
  if (!enabled) return false;
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
    await prepareChannels("beeps.wav");
    const minutes = Math.max(1, Math.round((at - Date.now()) / 60_000));
    const line = quote ? `Type this line to cancel it: “${quote}”` : "Tap to open. Type the line to cancel it.";
    const data = { screen: "wake-check", checkId: checkId ?? "" };
    await Notifications.scheduleNotificationAsync({
      identifier: WAKE_CHECK_NOTICE_ID,
      content: {
        title: `Wake-up Check in ${minutes} min`,
        body: line,
        sound: false,
        sticky: true,
        autoDismiss: false,
        data,
        priority: Notifications.AndroidNotificationPriority.HIGH as string,
        color: "#E3B368",
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(Date.now() + 1200),
        channelId: CHANNEL_WAKE_CHECK,
      },
    });
    // The native alarm engine rings the check at its time with a full-screen
    // notice and a looping sound. This due notice is only a fallback for a
    // build without the engine, so the check still warns once.
    if (withDue && at > Date.now() + 3000) {
      await Notifications.scheduleNotificationAsync({
        identifier: WAKE_CHECK_DUE_ID,
        content: {
          title: "Wake-up Check now",
          body: quote ? `Type this line to finish: “${quote}”` : "Tap to open and type the line.",
          sound: "beeps.wav",
          data,
          priority: Notifications.AndroidNotificationPriority.HIGH as string,
          color: "#E3B368",
          autoDismiss: false,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(at),
          channelId: CHANNEL_WAKE_CHECK,
        },
      });
    }
    return true;
  } catch {
    // The in-app check still runs.
    return false;
  }
}

export async function cancelWakeCheckNotice(): Promise<void> {
  if (!enabled) return;
  for (const id of [WAKE_CHECK_NOTICE_ID, WAKE_CHECK_DUE_ID]) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
    await Notifications.dismissNotificationAsync(id).catch(() => undefined);
  }
}
