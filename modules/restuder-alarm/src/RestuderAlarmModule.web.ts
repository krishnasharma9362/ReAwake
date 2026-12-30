import { NativeModule, registerWebModule } from "expo";

/**
 * The web build has no Android alarm engine. This stub keeps the import safe;
 * the app checks the platform before it calls any method.
 */
class RestuderAlarmModule extends NativeModule {
  async syncAlarms(): Promise<string> {
    return "{}";
  }
  async stopAlarm(): Promise<string> {
    return "{}";
  }
  async snoozeAlarm(): Promise<string> {
    return "{}";
  }
  async setAlarmPaused(): Promise<boolean> {
    return false;
  }
  async testAlarm(): Promise<string> {
    return "{}";
  }
  async status(): Promise<string> {
    return "{}";
  }
  async ringing(): Promise<string> {
    return "null";
  }
  async dismissNotification(): Promise<boolean> {
    return false;
  }
  async setImmersive(): Promise<boolean> {
    return false;
  }
  async alarmVolume(): Promise<string> {
    return "{}";
  }
  async setAlarmVolume(): Promise<boolean> {
    return false;
  }
  async openSettings(): Promise<boolean> {
    return false;
  }
  async setVolumeGuard(): Promise<boolean> {
    return false;
  }
}

export default registerWebModule(RestuderAlarmModule, "RestuderAlarm");
