import { BannerAd, BannerAdSize, TestIds } from "react-native-google-mobile-ads";
import { View } from "react-native";
import { getBannerUnitId } from "../lib/ads";

export function AdBanner() {
  const unitId = getBannerUnitId();
  return (
    <View style={{ alignItems: "center", marginVertical: 8 }}>
      <BannerAd unitId={unitId} size={BannerAdSize.BANNER} />
    </View>
  );
}
