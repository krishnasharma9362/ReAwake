import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, Text, View } from "react-native";
import { Card, Chip, FadeIn, Label, ScreenHeader, Button } from "../components/ui";
import { soundsByCategory, soundLocked, soundName, type SoundCategory } from "../lib/sounds";
import { useTheme } from "../theme";
import type { SoundId } from "../types";

const SCAPE_CATEGORIES: SoundCategory[] = ["Nature", "Gentle", "Lo-fi", "Study"];
const TIMER_PRESETS = [15, 30, 45, 60];

function clockLeft(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** One slow breathing cycle: in 4s, hold 2s, out 6s. */
const BREATH_PHASES: { label: string; seconds: number }[] = [
  { label: "Breathe in", seconds: 4 },
  { label: "Hold", seconds: 2 },
  { label: "Breathe out", seconds: 6 },
];
const BREATH_TOTAL_S = 60;

export function SleepScreen({
  track,
  playing,
  endsAt,
  now,
  pro,
  onTrack,
  onPlay,
  onStop,
  onTimer,
  onBreathDone,
  onUpgrade,
}: {
  track: SoundId;
  playing: boolean;
  endsAt: number | null;
  now: number;
  pro: boolean;
  /** Pick a track and start it at once. */
  onTrack: (id: SoundId) => void;
  onPlay: () => void;
  onStop: () => void;
  onTimer: (minutes: number) => void;
  onBreathDone: () => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const [category, setCategory] = useState<SoundCategory>("Nature");
  const [breathing, setBreathing] = useState(false);
  const [breathLeft, setBreathLeft] = useState(BREATH_TOTAL_S);
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [lockedName, setLockedName] = useState<string | null>(null);
  const scale = useRef(new Animated.Value(0.75)).current;

  const minutesLeft = endsAt === null ? null : Math.max(0, endsAt - now);
  const tracks = useMemo(() => soundsByCategory(category), [category]);
  const selectedLocked = soundLocked(track, pro);

  // A breathing session: a circle that grows and shrinks with each phase.
  useEffect(() => {
    if (!breathing) return;
    const started = Date.now();
    const cycleSeconds = BREATH_PHASES.reduce((sum, step) => sum + step.seconds, 0);
    let lastPhase = -1;
    const tick = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000);
      if (elapsed >= BREATH_TOTAL_S) {
        setBreathLeft(0);
        setBreathing(false);
        onBreathDone();
        return;
      }
      setBreathLeft(BREATH_TOTAL_S - elapsed);
      let inCycle = elapsed % cycleSeconds;
      let next = 0;
      for (let index = 0; index < BREATH_PHASES.length; index += 1) {
        if (inCycle < BREATH_PHASES[index].seconds) {
          next = index;
          break;
        }
        inCycle -= BREATH_PHASES[index].seconds;
      }
      if (next !== lastPhase) {
        lastPhase = next;
        setPhaseIndex(next);
        Animated.timing(scale, {
          toValue: next === 2 ? 0.75 : 1,
          duration: Math.max(400, BREATH_PHASES[next].seconds * 1000),
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }).start();
      }
    }, 250);
    return () => {
      clearInterval(tick);
      scale.stopAnimation();
    };
  }, [breathing, onBreathDone, scale]);

  const startBreathing = () => {
    if (breathing) {
      setBreathing(false);
      return;
    }
    setBreathLeft(BREATH_TOTAL_S);
    scale.setValue(0.75);
    setBreathing(true);
  };

  const phase = BREATH_PHASES[phaseIndex];

  /** One tap on a track selects it and starts it. */
  const pick = (id: SoundId) => {
    if (soundLocked(id, pro)) {
      // Say why, and do not select or play a different track.
      setLockedName(soundName(id));
      return;
    }
    setLockedName(null);
    onTrack(id);
    if (!(playing && track === id)) onPlay();
  };

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 12 }}
      showsVerticalScrollIndicator={false}
    >
      <FadeIn>
        <ScreenHeader
          title="Sleep"
          subtitle="Soundscapes play at once when you pick one. All offline."
        />
      </FadeIn>

      <FadeIn delay={30}>
        <View style={{ borderRadius: 24, overflow: "hidden" }}>
          <LinearGradient
            colors={theme.colors.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ padding: 18, gap: 12 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <View style={{ flex: 1 }}>
                <Label>Playing now</Label>
                <Text
                  numberOfLines={1}
                  style={{ color: theme.colors.text, fontSize: 19, fontWeight: "800", marginTop: 3 }}
                >
                  {playing ? soundName(track) : "Nothing playing"}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
                  {playing
                    ? minutesLeft === null
                      ? "Plays until you stop it."
                      : `Sleep timer stops it in ${clockLeft(minutesLeft)}.`
                    : "Tap any track below to start it."}
                </Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 999,
                  backgroundColor: theme.colors.accentSoft,
                }}
              >
                <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
                  {playing ? "ON" : "OFF"}
                </Text>
              </View>
            </View>

            {/* The centre control. It pauses and resumes the same player, so a
                second player never starts behind the first one. */}
            <View style={{ alignItems: "center", paddingVertical: 8 }}>
              <Pressable
                onPress={() => {
                  if (playing) onStop();
                  else onPlay();
                }}
                accessibilityRole="button"
                accessibilityLabel={playing ? "Pause soundscape" : "Play soundscape"}
                style={{
                  width: 86,
                  height: 86,
                  borderRadius: 43,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: theme.colors.accent,
                  borderWidth: 5,
                  borderColor: theme.colors.accentSoft,
                }}
              >
                <Text style={{ fontSize: 30, color: theme.colors.accentText }}>
                  {playing ? "❚❚" : "▶"}
                </Text>
              </Pressable>
              <Text style={{ color: theme.colors.textSoft, fontSize: 11, marginTop: 8 }}>
                {playing ? "Tap to pause" : "Tap to play"}
              </Text>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text
                style={{ color: theme.colors.muted, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 }}
              >
                SLEEP TIMER
              </Text>
              <View style={{ flex: 1 }} />
              {TIMER_PRESETS.map((minutes) => (
                <Chip
                  key={minutes}
                  label={`${minutes}m`}
                  selected={endsAt !== null && Math.abs((endsAt - now) / 60_000 - minutes) < 1}
                  onPress={() => onTimer(minutes)}
                />
              ))}
              <Chip label="Off" selected={endsAt === null} onPress={() => onTimer(0)} />
            </View>
          </LinearGradient>
        </View>
      </FadeIn>

      <FadeIn delay={60}>
        <Card style={{ gap: 10 }}>
          <Label>Soundscapes</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {SCAPE_CATEGORIES.map((name) => (
              <Chip
                key={name}
                label={name}
                selected={category === name}
                onPress={() => setCategory(name)}
              />
            ))}
          </View>
          {lockedName ? (
            <View
              style={{
                borderRadius: 12,
                borderWidth: 1,
                borderColor: theme.colors.accentSoft,
                backgroundColor: theme.colors.surfaceAlt,
                padding: 11,
                gap: 7,
              }}
            >
              <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "800" }}>
                🔒 {lockedName} needs ReAwake Pro
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 10.5, lineHeight: 15 }}>
                Nothing was selected or started. Three free tracks in each category stay open, and
                the current sound keeps playing.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button title="See Pro" compact onPress={onUpgrade} />
                <Button title="Close" compact variant="ghost" onPress={() => setLockedName(null)} />
              </View>
            </View>
          ) : null}
          {tracks.map((item) => {
            const locked = soundLocked(item.id, pro);
            const selected = track === item.id;
            const isPlaying = selected && playing;
            return (
              <Pressable
                key={item.id}
                onPress={() => pick(item.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 9,
                  paddingVertical: 9,
                  paddingHorizontal: 11,
                  borderRadius: 12,
                  backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: selected ? theme.colors.accent : theme.colors.border,
                  opacity: locked ? 0.6 : 1,
                }}
              >
                <View
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 13,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      color: selected ? theme.colors.accentText : theme.colors.textSoft,
                    }}
                  >
                    {isPlaying ? "❚❚" : "▶"}
                  </Text>
                </View>
                <Text
                  style={{
                    flex: 1,
                    color: selected ? theme.colors.accent : theme.colors.text,
                    fontSize: 13,
                    fontWeight: "700",
                  }}
                >
                  {item.name}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                  {locked ? "🔒 PRO" : item.hint}
                </Text>
              </Pressable>
            );
          })}
          <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 15 }}>
            {selectedLocked
              ? "This saved track needs ReAwake Pro, so it stays silent. Pick a free track to start."
              : "Every track plays from a bundled file. No internet is needed, and no two tracks share a file."}
          </Text>
        </Card>
      </FadeIn>

      <FadeIn delay={90}>
        <Card style={{ gap: 12, alignItems: "center" }}>
          <Label>Breathe</Label>
          <View style={{ height: 150, alignItems: "center", justifyContent: "center" }}>
            <Animated.View
              style={{
                width: 130,
                height: 130,
                borderRadius: 65,
                backgroundColor: theme.colors.accentSoft,
                borderWidth: 2,
                borderColor: theme.colors.accent,
                alignItems: "center",
                justifyContent: "center",
                transform: [{ scale }],
              }}
            >
              <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                {breathing ? phase.label : "Ready"}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
                {breathing ? `${breathLeft}s left` : "1 minute"}
              </Text>
            </Animated.View>
          </View>
          <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, textAlign: "center", lineHeight: 17 }}>
            Slow breathing lowers your heart rate before bed. In for 4, hold for 2, out for 6.
          </Text>
          <Button
            title={breathing ? "Stop breathing" : "Start 1-minute breath"}
            variant={breathing ? "soft" : "primary"}
            onPress={startBreathing}
          />
        </Card>
      </FadeIn>
    </ScrollView>
  );
}
