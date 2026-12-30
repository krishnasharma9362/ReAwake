import { TestIds } from "react-native-google-mobile-ads";

import { ADMOB } from "../config";
import { BUILD_CHANNEL, TEST_FEATURES } from "./testChannels";

declare const __DEV__: boolean | undefined;

const isTestBuild =
  (typeof __DEV__ !== "undefined" && __DEV__ === true) ||
  BUILD_CHANNEL !== "production" ||
  TEST_FEATURES;

export function bannerAdUnitId(): string {
  if (isTestBuild) return TestIds.BANNER;
  const id = (ADMOB.bannerAdUnitId ?? "").trim();
  return id || TestIds.BANNER;
}

export function interstitialAdUnitId(): string {
  if (isTestBuild) return TestIds.INTERSTITIAL;
  const id = (ADMOB.interstitialAdUnitId ?? "").trim();
  return id || TestIds.INTERSTITIAL;
}

export function rewardedAdUnitId(): string {
  if (isTestBuild) return TestIds.REWARDED;
  const id = (ADMOB.rewardedAdUnitId ?? "").trim();
  return id || TestIds.REWARDED;
}

export function adsTestModeLabel(): string {
  // Truthful label: the build shows test ads whenever a test unit is in use,
  // including when the owner has not set a live unit id yet.
  return rewardedAdUnitId() === TestIds.REWARDED ? "Test ads" : "Live ads";
}
