import { useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Divider } from "../components/ui";
import { previewSound, stopSound } from "../lib/sound";
import {
  defaultShelves,
  favouriteSounds,
  featuredSounds,
  searchSounds,
  shelfName,
} from "../lib/soundCatalog";
import { SOUNDS, soundGroups, soundLocked, soundName, type SoundInfo } from "../lib/sounds";
import { pickCustomSound } from "../lib/pickSound";
import { useTheme } from "../theme";
import type { CustomSoundEntry, SoundId } from "../types";

type Shelf = "mine" | "all" | "featured" | "favourites";

const PREVIEW_MS = 3600;

/**
 * Dedicated alarm sound screen. Search, favourites, shelves and one preview
 * player. The choice goes back to the alarm draft, so it is saved with it.
 */
export function SoundPicker({
  visible,
  sound,
  pro,
  favourites = [],
  onFavourite,
  onPick,
  onAddCustomSound,
  onRemoveCustomSound,
  onClose,
  onUpgrade,
}: {
  visible: boolean;
  sound: SoundId;
  pro: boolean;
  favourites?: SoundId[];
  onFavourite?: (id: SoundId) => void;
  onPick: (id: SoundId) => void;
  onAddCustomSound: (entry: CustomSoundEntry) => void;
  onRemoveCustomSound: (id: SoundId) => void;
  onClose: () => void;
  onUpgrade: () => void;
}) {
  const theme = useTheme();
  const [shelf, setShelf] = useState<Shelf>("all");
  const [playing, setPlaying] = useState<SoundId | null>(null);
  const [progress, setProgress] = useState(0);
  const [query, setQuery] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [lockedItem, setLockedItem] = useState<SoundInfo | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const mine = soundGroups().find((group) => group.category === "My sounds")?.items ?? [];
  const shelves = defaultShelves();
  const featured = featuredSounds();
  const starred = favouriteSounds(favourites, mine);
  const found = searchSounds(query, mine);

  const clearPreview = () => {
    if (stopTimer.current) {
      clearTimeout(stopTimer.current);
      stopTimer.current = null;
    }
    if (tickTimer.current) {
      clearInterval(tickTimer.current);
      tickTimer.current = null;
    }
    stopSound();
    setPlaying(null);
    setProgress(0);
  };

  useEffect(() => clearPreview, []);

  const preview = (id: SoundId) => {
    const locked = soundLocked(id, pro);
    if (locked) {
      // Explain the lock instead of jumping to the Pro page or choosing a
      // different sound behind the user's back.
      setLockedItem(SOUNDS.find((item) => item.id === id) ?? null);
      return;
    }
    if (playing === id) {
      clearPreview();
      return;
    }
    clearPreview();
    setPlaying(id);
    setProgress(0);
    void previewSound(id);
    const started = Date.now();
    tickTimer.current = setInterval(() => {
      setProgress(Math.min(1, (Date.now() - started) / PREVIEW_MS));
    }, 120);
    stopTimer.current = setTimeout(() => {
      setPlaying(null);
      setProgress(0);
      if (tickTimer.current) {
        clearInterval(tickTimer.current);
        tickTimer.current = null;
      }
      stopTimer.current = null;
    }, PREVIEW_MS);
  };

  const choose = (id: SoundId) => {
    const locked = soundLocked(id, pro);
    if (locked) {
      setLockedItem(SOUNDS.find((item) => item.id === id) ?? null);
      return;
    }
    onPick(id);
    preview(id);
  };

  const addMine = async () => {
    setNote(null);
    const picked = await pickCustomSound();
    if (!picked) return;
    onAddCustomSound(picked);
    onPick(picked.id);
    setShelf("mine");
    setNote(`Added "${picked.name}". It plays while the app is open.`);
  };

  const tabs: { id: Shelf; label: string }[] = [
    { id: "mine", label: "My sounds" },
    { id: "all", label: `All ${SOUNDS.length}` },
    { id: "featured", label: "Featured" },
    { id: "favourites", label: "★" },
  ];

  const row = (item: SoundInfo) => {
    const selected = sound === item.id;
    const locked = soundLocked(item.id, pro);
    const isPlaying = playing === item.id;
    const starredHere = favourites.includes(item.id);
    return (
      <View
        key={item.id}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
        }}
      >
        <Pressable
          onPress={() => preview(item.id)}
          hitSlop={8}
          accessibilityLabel={`${isPlaying ? "Stop" : "Preview"} ${item.name}`}
          style={{
            width: 34,
            height: 34,
            borderRadius: 17,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: isPlaying ? theme.colors.accent : theme.colors.surfaceAlt,
            overflow: "hidden",
          }}
        >
          <Text style={{ fontSize: 12, color: isPlaying ? theme.colors.accentText : theme.colors.textSoft }}>
            {isPlaying ? "❚❚" : "▶"}
          </Text>
        </Pressable>
        <Pressable onPress={() => choose(item.id)} style={{ flex: 1 }}>
          <Text
            style={{
              color: selected ? theme.colors.accent : theme.colors.text,
              fontSize: 14,
              fontWeight: "700",
            }}
          >
            {item.name}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
            {locked ? "Pro sound" : item.hint} · {shelfName(item.id)}
          </Text>
          {isPlaying ? (
            <View
              style={{
                height: 3,
                borderRadius: 2,
                backgroundColor: theme.colors.border,
                marginTop: 5,
                marginRight: 8,
              }}
            >
              <View
                style={{
                  width: `${Math.round(progress * 100)}%`,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: theme.colors.accent,
                }}
              />
            </View>
          ) : null}
        </Pressable>
        {onFavourite ? (
          <Pressable
            onPress={() => onFavourite(item.id)}
            hitSlop={8}
            accessibilityLabel={`${starredHere ? "Remove" : "Add"} ${item.name} ${starredHere ? "from" : "to"} favourites`}
          >
            <Text
              style={{
                color: starredHere ? theme.colors.accent : theme.colors.muted,
                fontSize: 16,
              }}
            >
              {starredHere ? "★" : "☆"}
            </Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => choose(item.id)} hitSlop={8}>
          <Text
            style={{
              color: selected ? theme.colors.accent : theme.colors.muted,
              fontSize: 12,
              fontWeight: "800",
            }}
          >
            {selected ? "✓" : locked ? "🔒 PRO" : "Use"}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <Modal animationType="slide" visible={visible} presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 10,
          }}
        >
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 13 }}>Close</Text>
          </Pressable>
          <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 15 }}>Alarm sound</Text>
          <View style={{ width: 38 }} />
        </View>

        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: theme.colors.accentSoft,
              padding: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Text style={{ fontSize: 18 }}>🔔</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.4, fontWeight: "800" }}>
                SELECTED
              </Text>
              <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800", marginTop: 2 }}>
                {soundName(sound)}
              </Text>
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{shelfName(sound)}</Text>
          </View>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search sounds"
            placeholderTextColor={theme.colors.muted}
            style={{
              marginTop: 8,
              backgroundColor: theme.colors.surfaceAlt,
              borderRadius: 12,
              color: theme.colors.text,
              paddingHorizontal: 12,
              paddingVertical: 9,
              fontSize: 13,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          />
        </View>

        <View style={{ flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingBottom: 8 }}>
          {tabs.map((item) => {
            const active = shelf === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  clearPreview();
                  setShelf(item.id);
                }}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 12,
                  alignItems: "center",
                  backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.accent : theme.colors.border,
                }}
              >
                <Text
                  style={{
                    color: active ? theme.colors.accentText : theme.colors.textSoft,
                    fontSize: 11,
                    fontWeight: "800",
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
          {lockedItem ? (
            <View
              style={{
                marginBottom: 12,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.colors.accentSoft,
                backgroundColor: theme.colors.surface,
                padding: 13,
                gap: 8,
              }}
            >
              <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
                🔒 {lockedItem.name} needs ReWakey Pro
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                This track is not selected and has not started. Three sounds in each category stay
                free, and all of your own phone files always work.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button title="See Pro" compact onPress={onUpgrade} />
                <Button
                  title="Keep browsing"
                  compact
                  variant="ghost"
                  onPress={() => setLockedItem(null)}
                />
              </View>
            </View>
          ) : null}

          {query.trim().length > 0 ? (
            <View>
              <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800", marginBottom: 4 }}>
                {found.length} result{found.length === 1 ? "" : "s"}
              </Text>
              {found.length === 0 ? (
                <Text style={{ color: theme.colors.muted, fontSize: 12 }}>
                  No sound matches "{query}". Try another word, or add a file from your phone.
                </Text>
              ) : (
                found.map(row)
              )}
            </View>
          ) : shelf === "mine" ? (
            <View style={{ gap: 10 }}>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
                Pick an audio file from your phone. It is copied into the app, so it plays when the
                original file moves. The Android ring service needs a bundled fallback if Android
                cannot read the file.
              </Text>
              {mine.length === 0 ? (
                <View
                  style={{
                    backgroundColor: theme.colors.surface,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    padding: 14,
                  }}
                >
                  <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                    No sounds from your phone yet
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 3 }}>
                    Add a song or a recording to use it as an alarm.
                  </Text>
                </View>
              ) : (
                mine.map((item) => {
                  const selected = sound === item.id;
                  const isPlaying = playing === item.id;
                  return (
                    <View
                      key={item.id}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        backgroundColor: theme.colors.surface,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                        padding: 10,
                      }}
                    >
                      <Pressable
                        onPress={() => preview(item.id)}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: theme.colors.surfaceAlt,
                        }}
                      >
                        <Text style={{ fontSize: 11, color: theme.colors.textSoft }}>
                          {isPlaying ? "❚❚" : "▶"}
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => choose(item.id)} style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: selected ? theme.colors.accent : theme.colors.text,
                            fontSize: 13,
                            fontWeight: "700",
                          }}
                        >
                          {item.name}
                        </Text>
                        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>From your phone</Text>
                      </Pressable>
                      <Pressable onPress={() => choose(item.id)} hitSlop={6}>
                        <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                          {selected ? "✓" : "Use"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          if (sound === item.id) onPick("siren");
                          clearPreview();
                          onRemoveCustomSound(item.id);
                        }}
                        hitSlop={6}
                      >
                        <Text style={{ color: theme.colors.danger, fontSize: 11 }}>Remove</Text>
                      </Pressable>
                    </View>
                  );
                })
              )}
              <Button title="Add from phone" compact variant="soft" onPress={addMine} />
              {note ? <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{note}</Text> : null}
            </View>
          ) : shelf === "favourites" ? (
            <View>
              <Text style={{ color: theme.colors.text, fontSize: 15, fontWeight: "800", marginBottom: 4 }}>
                Favourites
              </Text>
              {starred.length === 0 ? (
                <Text style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>
                  Tap the star next to any sound. It appears here, so your best sounds are one tap
                  away.
                </Text>
              ) : (
                starred.map(row)
              )}
            </View>
          ) : shelf === "featured" ? (
            <View>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18, marginBottom: 6 }}>
                A curated pack of sounds made for ReWakey. It is not a live chart and no network is
                needed. Every sound is original and ships inside the app. Locked tracks show a PRO
                badge and explain the upgrade before anything is selected.
              </Text>
              <View
                style={{
                  backgroundColor: theme.colors.accentSoft,
                  borderRadius: 10,
                  padding: 8,
                  marginBottom: 8,
                }}
              >
                <Text style={{ color: theme.colors.text, fontSize: 11 }}>
                  Featured pack, last update: December 2026 · 12 sounds
                </Text>
              </View>
              {featured.map(row)}
            </View>
          ) : (
            <View>
              {shelves.map((section) => (
                <View key={section.id} style={{ marginBottom: 8 }}>
                  <Text
                    style={{
                      color: theme.colors.text,
                      fontSize: 15,
                      fontWeight: "800",
                      marginTop: 6,
                    }}
                  >
                    {section.title}
                  </Text>
                  {section.note ? (
                    <Text style={{ color: theme.colors.muted, fontSize: 11, marginBottom: 2 }}>
                      {section.note}
                    </Text>
                  ) : null}
                  {section.items.map(row)}
                </View>
              ))}
              <Divider />
              <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 16 }}>
                One sound is used for this alarm. It is saved with the alarm and stays after a
                restart. All sounds are generated for ReWakey or come from your phone.
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
