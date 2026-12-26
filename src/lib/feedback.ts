import { Alert, Platform } from "react-native";
import * as Haptics from "expo-haptics";

export function confirmAction(title: string, message: string, label: string, onYes: () => void): void {
  if (Platform.OS === "web") {
    const ok =
      typeof window !== "undefined" && typeof window.confirm === "function"
        ? window.confirm(`${title}\n\n${message}`)
        : true;
    if (ok) onYes();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancel", style: "cancel" },
    { text: label, style: "destructive", onPress: onYes },
  ]);
}

export function note(title: string, message: string): void {
  // A blocking browser alert would freeze the web preview. The UI shows the
  // result already, so the message is only needed on phones.
  if (Platform.OS === "web") return;
  Alert.alert(title, message);
}

export function tapFeedback(enabled: boolean): void {
  if (!enabled || Platform.OS === "web") return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}

export function successFeedback(enabled: boolean): void {
  if (!enabled || Platform.OS === "web") return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
