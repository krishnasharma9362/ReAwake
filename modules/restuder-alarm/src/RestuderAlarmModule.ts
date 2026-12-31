import { NativeModule, requireNativeModule } from "expo";

/** Methods implemented by the Kotlin module. Every reply is JSON text. */
declare class RestuderAlarmModule extends NativeModule {
  syncAlarms(json: string): Promise<string>;
  stopAlarm(alarmId: string | null): Promise<string>;
  snoozeAlarm(alarmId: string, minutes: number): Promise<string>;
  setAlarmPaused(alarmId: string | null, paused: boolean): Promise<boolean>;
  testAlarm(json: string, seconds: number): Promise<string>;
  /** Schedule the native full-screen Wake-up Check ring at an exact time. */
  scheduleWakeCheck(checkId: string, at: number, sound: string): Promise<boolean>;
  /** Stop the check ring now and remove its schedule. */
  cancelWakeCheck(checkId: string): Promise<boolean>;
  status(): Promise<string>;
  ringing(): Promise<string>;
  dismissNotification(): Promise<boolean>;
  setImmersive(enabled: boolean): Promise<boolean>;
  alarmVolume(): Promise<string>;
  setAlarmVolume(percent: number): Promise<boolean>;
  openSettings(kind: string): Promise<boolean>;
  setVolumeGuard(enabled: boolean): Promise<boolean>;
  copyText(text: string): Promise<boolean>;
  addListener(eventName: string, listener: (event: unknown) => void): { remove: () => void };
}

export default requireNativeModule<RestuderAlarmModule>("RestuderAlarm");
