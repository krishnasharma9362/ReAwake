import { useState } from "react";
import { View } from "react-native";
import { BannerAd, BannerAdSize } from "react-native-google-mobile-ads";

import { bannerAdUnitId } from "../lib/ads";
import { useTheme } from "../theme";

export function AdBanner({
  visible = true,
  personalised = true,
}: {
  visible?: boolean;
  personalised?: boolean;
}) {
  const [hidden, setHidden] = useState(false);

  if (!visible || hidden) return null;

  return (
    <View style={{ alignItems: "center", paddingVertical: 4 }}>
      <BannerAd
        unitId={bannerAdUnitId()}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={{ requestNonPersonalizedAdsOnly: !personalised }}
        onAdFailedToLoad={() => setHidden(true)}
      />
    </View>
  );
}
