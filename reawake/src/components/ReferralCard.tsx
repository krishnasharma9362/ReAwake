import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useTheme } from "../theme";
import { referralService } from "../services/referral";

export function ReferralCard({ account, compact }: { account: any; compact?: boolean }) {
  const theme = useTheme();
  const [status, setStatus] = useState<{ referred: boolean } | null>(null);
  useEffect(() => {
    if (!account) return;
    void referralService(account).status().then(setStatus);
  }, [account]);
  if (!account) return null;
  return (
    <View>
      <Text style={{ color: theme.colors.text }}>
        {status?.referred ? "You were referred — thanks!" : "No referral recorded yet."}
      </Text>
    </View>
  );
}
