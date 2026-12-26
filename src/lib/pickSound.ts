import * as DocumentPicker from "expo-document-picker";
import type { CustomSoundEntry } from "../types";
import { customSoundId } from "./sounds";
import { id } from "./time";

/**
 * Lets the user pick an audio file from the phone. The file is copied into the
 * app cache, so it plays in the app. A phone file cannot be used as an Android
 * notification channel sound, so closed-app reminders use a bundled sound.
 */
export async function pickCustomSound(): Promise<CustomSoundEntry | null> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: "audio/*",
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets || result.assets.length === 0) return null;
    const asset = result.assets[0];
    const name = (asset.name ?? "My sound").replace(/\.[^.]+$/, "").slice(0, 28);
    return { id: customSoundId(id()), name, uri: asset.uri };
  } catch {
    return null;
  }
}
