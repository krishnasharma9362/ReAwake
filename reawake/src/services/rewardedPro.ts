import { RewardedAd, RewardedAdEventType, AdEventType } from "react-native-google-mobile-ads";

import { rewardedAdUnitId } from "../lib/ads";
import { verifyIntegrity } from "./integrity";
import { fetchMyEntitlement } from "./backend";
import { withEntitlement } from "../lib/entitlements";
import type { Settings } from "../types";

export interface RewardedProResult {
  ok: boolean;
  message: string;
}

export async function claimRewardedProDay(
  currentSettings: Settings,
  onEntitlement: (settings: Partial<Settings>) => void,
): Promise<RewardedProResult> {
  const integrity = await verifyIntegrity("rewarded_pro");
  if (!integrity.ok) {
    return { ok: false, message: integrity.message ?? "Integrity check failed." };
  }

  const ad = RewardedAd.createForAdRequest(rewardedAdUnitId());
  return new Promise<RewardedProResult>((resolve) => {
    let earned = false;
    const unsubscribeLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      ad.show();
    });
    const unsubscribeEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
      earned = true;
    });
    const unsubscribeClosed = ad.addAdEventListener(AdEventType.CLOSED, async () => {
      unsubscribeLoaded();
      unsubscribeEarned();
      unsubscribeClosed();
      if (!earned) {
        resolve({ ok: false, message: "Ad not completed." });
        return;
      }
      // Server grants the reward via AdMob SSV. Poll entitlement after a short delay.
      setTimeout(async () => {
        try {
          const entitlement = await fetchMyEntitlement();
          if (entitlement) {
            onEntitlement(withEntitlement(entitlement));
            resolve({ ok: true, message: "24 hours of Pro added." });
          } else {
            resolve({ ok: false, message: "Reward is pending server verification." });
          }
        } catch {
          resolve({ ok: false, message: "Could not verify reward." });
        }
      }, 2000);
    });
    const unsubscribeError = ad.addAdEventListener(AdEventType.ERROR, () => {
      unsubscribeLoaded();
      unsubscribeEarned();
      unsubscribeClosed();
      unsubscribeError();
      resolve({ ok: false, message: "Ad failed to load." });
    });
    ad.load();
  });
}
