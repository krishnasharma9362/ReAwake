import { Image, type ImageStyle, type StyleProp } from "react-native";
import { isPro } from "../lib/premium";
import { useStore } from "../store";

const BLACK = require("../../assets/brand-mark-black.png");
const WHITE = require("../../assets/brand-mark-white.png");

/**
 * The in-app logo. It follows the launcher choice: free users always see the
 * black mark, Pro users see the one they picked. Both images are complete
 * tiles, so they read on a light and on a dark screen.
 */
export function BrandMark({ size = 48, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  const { state } = useStore();
  const white = isPro(state.settings) && state.settings.appLogo === "white";
  return (
    <Image
      source={white ? WHITE : BLACK}
      accessibilityLabel="ReWakey logo"
      style={[{ width: size, height: size, borderRadius: size * 0.28 }, style]}
    />
  );
}
