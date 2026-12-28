import { Platform } from "react-native";
import { CRASH_REPORTING, SENTRY_DSN } from "../config";
import { APP_VERSION } from "./version";

/**
 * Crash reporting. It is on only when app.json holds a Sentry DSN. With no
 * DSN, nothing starts and no network call is made.
 *
 * What is sent: the error, the app version, the Android version and the phone
 * model. What is never sent: the account email or name, alarm labels, alarm
 * times, missions, sounds, or support messages.
 */
let started = false;

export function crashReportingOn(): boolean {
  return CRASH_REPORTING && started;
}

export function startCrashReporting(): void {
  if (started || !CRASH_REPORTING) return;
  try {
    // Loaded only when a DSN exists, so a build without one carries no work.
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    Sentry.init({
      dsn: SENTRY_DSN,
      release: `rewakey@${APP_VERSION}`,
      dist: String(Platform.OS === "android" ? "android" : "ios"),
      // No user identity and no request bodies.
      sendDefaultPii: false,
      // Errors only. No performance tracing, so the free tier lasts longer.
      tracesSampleRate: 0,
      enableAutoSessionTracking: false,
      beforeSend(event) {
        // A crash report never needs the account or any alarm text.
        delete event.user;
        if (event.extra) {
          delete event.extra.alarm;
          delete event.extra.label;
          delete event.extra.email;
        }
        return event;
      },
    });
    started = true;
  } catch {
    // A missing native module or a bad DSN must never stop the app.
    started = false;
  }
}

/** Record a handled error without a crash. Used by the error boundary. */
export function reportError(error: Error, where: string): void {
  if (!started) return;
  try {
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    Sentry.captureException(error, { tags: { where } });
  } catch {
    // Reporting is optional.
  }
}

/** Raise a test crash, so the owner can confirm delivery. */
export function sendTestCrash(): boolean {
  if (!started) return false;
  try {
    const Sentry = require("@sentry/react-native") as typeof import("@sentry/react-native");
    Sentry.captureException(new Error("ReWakey crash report test"));
    return true;
  } catch {
    return false;
  }
}
