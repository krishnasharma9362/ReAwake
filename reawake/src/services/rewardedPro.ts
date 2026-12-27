import { getRewardedUnitId } from "../lib/ads";
import { verifyIntegrity } from "./integrity";

export async function claimRewardedPro(): Promise<{ ok: boolean; message: string }> {
  const integrity = await verifyIntegrity("rewarded_pro");
  if (!integrity.ok) return { ok: false, message: integrity.message ?? "Integrity failed" };
  // Show rewarded ad (unit id from ads lib). The actual grant is server-verified.
  try {
    const { RewardedAd, RewardedAdEventType } = await import("react-native-google-mobile-ads");
    const ad = RewardedAd.createForAdRequest(getRewardedUnitId());
    await new Promise<void>((resolve, reject) => {
      const unsub = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        resolve();
        unsub();
      });
      ad.load();
      ad.show().catch(reject);
    });
  } catch {
    return { ok: false, message: "Ad could not be shown." };
  }
  return { ok: true, message: "Reward pending server verification." };
}
