import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";
import { Button, Card, Divider, Label } from "../components/ui";
import { adsTestModeLabel } from "../lib/ads";
import { getPrivacyState, showPrivacyOptions, type PrivacyState } from "../services/consent";
import { useTheme } from "../theme";
import type { Settings } from "../types";

/**
 * In-app Privacy choices screen for every user in every region.
 * It shows the real Google UMP state and always gives a working control:
 * the UMP form where Google has one, and the personalised ads switch
 * everywhere. It never ends at "not required in your region".
 */
export function PrivacyScreen({
  settings,
  onSettings,
  onOpenPolicy,
}: {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onOpenPolicy: () => void;
}) {
  const theme = useTheme();
  const [state, setState] = useState<PrivacyState | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const personalised = settings.personalisedAds !== false;

  const refresh = () => {
    let live = true;
    void getPrivacyState().then((next) => {
      if (live) setState(next);
    });
    return () => {
      live = false;
    };
  };

  useEffect(refresh, []);

  const openForm = async () => {
    setBusy(true);
    const result = await showPrivacyOptions();
    setBusy(false);
    setMessage(result.message);
    void getPrivacyState().then(setState);
  };

  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 8 }}>
        <Label>Privacy choices</Label>
        <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
          {state ? state.summary : "Reading the ad consent state…"}
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
          {state ? state.action : "You can use the switch below in every region."}
        </Text>
        <Divider />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
              Personalised ads
            </Text>
            <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
              {personalised
                ? "On. Ads can use your interests."
                : "Off. ReWakey asks Google for non-personal ads only."}
            </Text>
          </View>
          <Switch
            testID="privacy-personalised"
            value={personalised}
            onValueChange={(value) => {
              onSettings({ personalisedAds: value });
              setMessage(value ? "Personalised ads are on." : "Personalised ads are off.");
            }}
            trackColor={{ false: theme.colors.border, true: theme.colors.accent }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      <Card style={{ gap: 8 }}>
        <Label>Google consent form</Label>
        <Button
          title={busy ? "Opening…" : "Change ad consent"}
          compact
          disabled={busy}
          testID="privacy-consent"
          onPress={openForm}
        />
        {message ? (
          <Text
            testID="privacy-consent-message"
            style={{ color: theme.colors.textSoft, fontSize: 10.5, lineHeight: 15 }}
          >
            {message}
          </Text>
        ) : null}
        <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
          Google shows this form only where the law needs it. Where it does not, the switch above is your control.
        </Text>
      </Card>

      <Card style={{ gap: 6 }}>
        <Label>What ReWakey uses</Label>
        {[
          ["Ad mode", adsTestModeLabel()],
          ["Consent state", state ? state.status : "Reading…"],
          ["Ads allowed now", state ? (state.canRequestAds ? "Yes" : "No") : "Reading…"],
          ["Privacy options form", state ? (state.privacyOptionsRequired ? "Required here" : state.consentFormAvailable ? "Available here" : "Not offered here") : "Reading…"],
        ].map(([label, value]) => (
          <View key={label} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11.5 }}>{label}</Text>
            <Text style={{ color: theme.colors.text, fontSize: 11.5, fontWeight: "700" }}>{value}</Text>
          </View>
        ))}
        <Divider />
        <Button title="Read Privacy Policy" compact variant="ghost" onPress={onOpenPolicy} />
      </Card>
    </View>
  );
}
