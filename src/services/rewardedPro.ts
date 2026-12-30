import { RewardedAd, RewardedAdEventType, AdEventType } from "react-native-google-mobile-ads";

import { rewardedAdUnitId } from "../lib/ads";
import { supabase } from "../lib/supabase";
import { getIntegrityToken } from "./integrity";
import { functionErrorMessage } from "./referral";
import { withEntitlement } from "../lib/entitlements";
import type { Settings } from "../types";

/**
 * Rewarded ad → 24 hours of Pro.
 *
 * The server grants the reward, not this file. The flow is:
 * 1. The user watches a rewarded ad.
 * 2. The ad fires its reward event.
 * 3. The app calls the `rewarded-claim` Edge Function with the signed-in
 *    user's token and a Play Integrity token (when the phone can make one).
 * 4. The server checks the user, the cooldown, the daily limit, the 3-day
 *    bank cap and Play Integrity (when enforced), then writes the row.
 * 5. The app shows the exact server message, or the exact reason it failed.
 */
export interface RewardedProResult {
  ok: boolean;
  message: string;
}

const AD_LOAD_TIMEOUT_MS = 25000;

async function claimOnServer(): Promise<RewardedProResult> {
  if (!supabase) {
    return { ok: false, message: "Sign in to claim an ad reward." };
  }
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { ok: false, message: "Sign in to claim an ad reward." };
  }
  const integrityToken = await getIntegrityToken("rewarded_pro");
  try {
    const { data, error } = await supabase.functions.invoke("rewarded-claim", {
      body: { integrityToken },
    });
    const body = (data ?? {}) as { ok?: boolean; message?: string };
    if (error) {
      const real = await functionErrorMessage(error, data);
      return {
        ok: false,
        message: real || "Could not verify the reward. Check your connection and try again.",
      };
    }
    if (body.ok !== true) {
      return { ok: false, message: body.message || "The server did not grant the reward." };
    }
    return { ok: true, message: body.message || "24 hours of Pro added." };
  } catch {
    return { ok: false, message: "Could not reach the reward service. Check your connection and try again." };
  }
}

export async function claimRewardedProDay(
  currentSettings: Settings,
  onEntitlement: (settings: Partial<Settings>) => void,
): Promise<RewardedProResult> {
  if (!supabase) {
    return { ok: false, message: "Sign in to claim an ad reward." };
  }
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { ok: false, message: "Sign in to claim an ad reward." };
  }

  const ad = RewardedAd.createForAdRequest(rewardedAdUnitId(), {
    // The Privacy choices switch controls personalised ads.
    requestNonPersonalizedAdsOnly: currentSettings.personalisedAds === false,
    // AdMob SSV uses these values at public launch (see supabase/DEPLOY.md).
    serverSideVerificationOptions: {
      userId: userData.user.id,
      customData: "rewarded_pro",
    },
  });

  return new Promise<RewardedProResult>((resolve) => {
    let earned = false;
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribes: (() => void)[] = [];

    const settle = (result: RewardedProResult) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      for (const stop of unsubscribes) stop();
      resolve(result);
    };

    unsubscribes.push(
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
        if (timer) clearTimeout(timer);
        if (settled) return;
        try {
          void ad.show().catch(() =>
            settle({ ok: false, message: "The ad could not open. Try again." }),
          );
        } catch {
          settle({ ok: false, message: "The ad could not open. Try again." });
        }
      }),
    );
    unsubscribes.push(
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }),
    );
    unsubscribes.push(
      ad.addAdEventListener(AdEventType.CLOSED, () => {
        if (!earned) {
          settle({
            ok: false,
            message: "Ad closed before the reward. Watch the full ad to get 24 hours of Pro.",
          });
          return;
        }
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        for (const stop of unsubscribes) stop();
        void claimOnServer().then(async (result) => {
          if (result.ok) {
            try {
              const { fetchMyEntitlement } = await import("./backend");
              const entitlement = await fetchMyEntitlement();
              if (entitlement) onEntitlement(withEntitlement(entitlement));
            } catch {
              // The server message still tells the truth about the grant.
            }
          }
          resolve(result);
        });
      }),
    );
    unsubscribes.push(
      ad.addAdEventListener(AdEventType.ERROR, (error) => {
        const detail = (error as { message?: string } | null)?.message;
        settle({
          ok: false,
          message: detail ? `Ad failed to load: ${detail}` : "Ad failed to load. Try again.",
        });
      }),
    );

    timer = setTimeout(() => {
      settle({
        ok: false,
        message: "The ad is taking too long to load. Check your connection and try again.",
      });
    }, AD_LOAD_TIMEOUT_MS);

    ad.load();
  });
}
