import { __DEV__ } from "react-native";
import { ADMOB } from "../config";

const TEST = {
  banner: "ca-app-pub-3940256099942544/6300978111",
  interstitial: "ca-app-pub-3940256099942544/1033173712",
  rewarded: "ca-app-pub-3940256099942544/5224354917",
};

export function isTestMode() {
  return __DEV__ || true; // TODO: gate by build channel
}

export function getBannerUnitId() {
  if (isTestMode()) return TEST.banner;
  return ADMOB.bannerAdUnitId || TEST.banner;
}

export function getInterstitialUnitId() {
  if (isTestMode()) return TEST.interstitial;
  return ADMOB.interstitialAdUnitId || TEST.interstitial;
}

export function getRewardedUnitId() {
  if (isTestMode()) return TEST.rewarded;
  return ADMOB.rewardedAdUnitId || TEST.rewarded;
}
