import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { soundsByCategory, soundLocked, soundName, type SoundCategory } from "../lib/sounds";
import type { SoundId } from "../types";

export interface MusicPalette {
  text: string;
  soft: string;
  track: string;
  accent: string;
  accentText: string;
  surface: string;
}

const CATEGORIES: SoundCategory[] = ["Lo-fi", "Gentle", "Nature", "Study"];

/**
 * Calm music control for the running timer. It uses the look colours of the
 * timer, so the music sits inside the full-screen timer without a style break.
 */
export function MusicPanel({
  palette,
  musicId,
  playing,
  pro,
  onMusic,
  onToggle,
  onUpgrade,
}: {
  palette: MusicPalette;
  musicId: SoundId;
  playing: boolean;
  pro: boolean;
  onMusic: (id: SoundId) => void;
  onToggle: () => void;
  onUpgrade: () => void;
}) {
  const [category, setCategory] = useState<SoundCategory>("Lo-fi");

  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={onToggle}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: playing ? palette.accent : palette.track,
            backgroundColor: playing ? palette.accent : "transparent",
          }}
        >
          <Text style={{ fontSize: 11, color: playing ? palette.accentText : palette.text }}>
            {playing ? "⏸" : "▶"}
          </Text>
          <Text
            style={{
              color: playing ? palette.accentText : palette.text,
              fontSize: 12,
              fontWeight: "800",
            }}
          >
            {playing ? "Pause" : "Play"}
          </Text>
        </Pressable>
        <Text numberOfLines={1} style={{ color: palette.soft, fontSize: 11, flex: 1 }}>
          {soundName(musicId)}
        </Text>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
        {CATEGORIES.map((name) => {
          const selected = category === name;
          return (
            <Pressable
              key={name}
              onPress={() => setCategory(name)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: 999,
                backgroundColor: selected ? palette.accent : "transparent",
                borderWidth: 1,
                borderColor: selected ? palette.accent : palette.track,
              }}
            >
              <Text
                style={{
                  color: selected ? palette.accentText : palette.soft,
                  fontSize: 10,
                  fontWeight: "700",
                }}
              >
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 4 }}>
        {soundsByCategory(category).map((track) => {
          const selected = musicId === track.id;
          const locked = soundLocked(track.id, pro);
          return (
            <Pressable
              key={track.id}
              onPress={() => (locked ? onUpgrade() : onMusic(track.id))}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingVertical: 6,
                paddingHorizontal: 8,
                borderRadius: 9,
                backgroundColor: selected ? palette.surface : "transparent",
                borderWidth: 1,
                borderColor: selected ? palette.accent : "transparent",
                opacity: locked ? 0.6 : 1,
              }}
            >
              <Text style={{ fontSize: 10, color: selected ? palette.accent : palette.soft }}>
                {selected && playing ? "🔊" : "♪"}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  color: selected ? palette.accent : palette.text,
                  fontSize: 12,
                  fontWeight: "700",
                }}
              >
                {track.name}
              </Text>
              <Text style={{ color: palette.soft, fontSize: 9 }}>
                {locked ? "🔒 PRO" : track.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
