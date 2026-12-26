import { useState } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Chip, Divider, Label } from "../components/ui";
import { MissionPreview } from "../components/MissionPreview";
import { TimeWheel } from "../components/Wheel";
import {
  MISSIONS,
  MISSION_CATEGORIES,
  missionCategory,
  missionLimit,
  missionsByCategory,
  type MissionInfo,
} from "../missions/catalog";
import { QUOTES, quoteById } from "../lib/quotes";
import { soundName } from "../lib/sounds";
import { WAKE_CHECK_FEATURE } from "../lib/premium";
import { DAY_SHORT, repeatLabel } from "../lib/time";
import { useTheme } from "../theme";
import { SoundPicker } from "./SoundPicker";
import type { Alarm, CustomSoundEntry, Difficulty, MissionId } from "../types";

const REPEAT_PRESETS: { label: string; days: number[] }[] = [
  { label: "Once", days: [] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Weekends", days: [0, 6] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

const DIFFICULTY_NAMES = { 1: "Easy", 2: "Normal", 3: "Hard" } as const;

/**
 * One clean alarm screen. The essentials come first: time, label, repeat,
 * mission, sound. Everything else waits behind "Advanced options".
 */
export function AlarmEditor({
  initial,
  others,
  pro,
  onClose,
  onSave,
  onDelete,
  onUpgrade,
  onAddCustomSound,
  onRemoveCustomSound,
}: {
  initial: Alarm;
  others: Alarm[];
  pro: boolean;
  onClose: () => void;
  onSave: (alarm: Alarm) => void;
  onDelete: (alarmId: string) => void;
  onUpgrade: () => void;
  onAddCustomSound: (sound: CustomSoundEntry) => void;
  onRemoveCustomSound: (soundId: string) => void;
}) {
  const theme = useTheme();
  // The title must stay below the phone status bar on every screen size.
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Alarm>({ ...initial, missions: [...initial.missions] });
  const [soundOpen, setSoundOpen] = useState(false);
  const [missionOpen, setMissionOpen] = useState(false);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [missionInfo, setMissionInfo] = useState<MissionInfo | null>(null);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteDraft, setQuoteDraft] = useState(draft.wakeQuote ?? QUOTES[0].id);
  const [wakeInfo, setWakeInfo] = useState(false);
  const [limitNote, setLimitNote] = useState<string | null>(null);
  const [dupWarn, setDupWarn] = useState(false);

  const limit = missionLimit(pro);
  const isNew = !others.some((alarm) => alarm.id === initial.id);
  const preset = REPEAT_PRESETS.find((item) => item.days.join() === draft.days.join());
  const customDays = !preset;
  const selectedMissions = MISSIONS.filter((mission) => draft.missions.includes(mission.id));
  const showDifficulty = selectedMissions.some((mission) => mission.usesDifficulty !== false);
  const duplicate = others.some(
    (alarm) =>
      alarm.id !== draft.id &&
      alarm.hour === draft.hour &&
      alarm.minute === draft.minute &&
      alarm.days.join() === draft.days.join(),
  );

  const patch = (update: Partial<Alarm>) => {
    setLimitNote(null);
    setDupWarn(false);
    setDraft((current) => ({ ...current, ...update }));
  };

  const toggleDay = (day: number) => {
    patch({
      days: draft.days.includes(day)
        ? draft.days.filter((item) => item !== day)
        : [...draft.days, day].sort(),
    });
  };

  const toggleMission = (missionId: MissionId) => {
    if (draft.missions.includes(missionId)) {
      if (draft.missions.length === 1) {
        setLimitNote("Keep at least one mission. It is what stops the alarm.");
        return;
      }
      patch({ missions: draft.missions.filter((item) => item !== missionId) });
      return;
    }
    if (draft.missions.length >= limit) {
      setLimitNote(pro ? "5 missions is the limit." : "Free plan: 2 missions. Pro: 5.");
      return;
    }
    patch({ missions: [...draft.missions, missionId] });
  };

  const summary =
    selectedMissions.length === 0
      ? "No mission"
      : selectedMissions.length === 1
        ? selectedMissions[0].name
        : `${selectedMissions[0].name} +${selectedMissions.length - 1}`;

  const save = () => {
    if (duplicate && !dupWarn) {
      setDupWarn(true);
      return;
    }
    onSave({
      ...draft,
      label: draft.label.trim(),
      missions: draft.missions.length > 0 ? draft.missions : ["math"],
      enabled: true,
    });
  };

  return (
    <Modal animationType="slide" visible presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }} edges={["top", "bottom"]}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
        >
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.textSoft, fontSize: 13 }}>Cancel</Text>
          </Pressable>
          <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 15 }}>
            {isNew ? "New alarm" : "Edit alarm"}
          </Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 24, gap: 14 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Time: the one thing that must be obvious. */}
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 24,
              paddingTop: 14,
              paddingBottom: 10,
              alignItems: "center",
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <TimeWheel
              hour={draft.hour}
              minute={draft.minute}
              onChange={(hour, minute) => patch({ hour, minute })}
              compact
            />
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, marginTop: 6, fontWeight: "700" }}>
              {repeatLabel(draft.days)}
            </Text>
          </View>

          <View style={{ gap: 6 }}>
            <Label>Label (optional)</Label>
            <TextInput
              value={draft.label}
              onChangeText={(label) => patch({ label })}
              placeholder="Wake up, college, gym"
              placeholderTextColor={theme.colors.muted}
              maxLength={40}
              style={{
                backgroundColor: theme.colors.surface,
                borderRadius: 14,
                color: theme.colors.text,
                paddingHorizontal: 14,
                paddingVertical: 12,
                fontSize: 14,
                borderWidth: 1,
                borderColor: theme.colors.border,
              }}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Label>Repeat</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {REPEAT_PRESETS.map((item) => (
                <Chip
                  key={item.label}
                  label={item.label}
                  selected={item.days.join() === draft.days.join()}
                  onPress={() => patch({ days: item.days })}
                />
              ))}
              <Chip
                label="Custom"
                selected={customDays}
                onPress={() => {
                  if (!customDays) patch({ days: [1, 3, 5] });
                }}
              />
            </View>
            {customDays ? (
              <View style={{ flexDirection: "row", gap: 5 }}>
                {DAY_SHORT.map((day, index) => {
                  const active = draft.days.includes(index);
                  return (
                    <Pressable
                      key={index}
                      onPress={() => toggleDay(index)}
                      style={{
                        flex: 1,
                        paddingVertical: 9,
                        borderRadius: 10,
                        alignItems: "center",
                        backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: active ? theme.colors.accentText : theme.colors.textSoft,
                          fontWeight: "800",
                          fontSize: 11,
                        }}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* Mission: one row. Tap it to open the mission list. */}
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Label>Mission</Label>
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                {draft.missions.length}/{limit}
              </Text>
            </View>
            <Pressable
              onPress={() => setMissionOpen((value) => !value)}
              style={{
                backgroundColor: theme.colors.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: missionOpen ? theme.colors.accent : theme.colors.border,
                paddingHorizontal: 14,
                paddingVertical: 13,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Text style={{ fontSize: 16 }}>{selectedMissions[0]?.emoji ?? "🎯"}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "700" }}>
                  {summary}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
                  You must finish it to stop the alarm.
                </Text>
              </View>
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>{missionOpen ? "▴" : "▾"}</Text>
            </Pressable>

            {missionOpen ? (
              <View style={{ gap: 8 }}>
                {selectedMissions.map((mission) => (
                  <View
                    key={mission.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      backgroundColor: theme.colors.accentSoft,
                      borderRadius: 12,
                      padding: 10,
                    }}
                  >
                    <Text style={{ fontSize: 14 }}>{mission.emoji}</Text>
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                      {mission.name}
                    </Text>
                    <Pressable onPress={() => setMissionInfo(mission)} hitSlop={6}>
                      <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                        Preview
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => toggleMission(mission.id)} hitSlop={6}>
                      <Text style={{ color: theme.colors.danger, fontSize: 11, fontWeight: "700" }}>
                        Remove
                      </Text>
                    </Pressable>
                  </View>
                ))}

                {limitNote ? (
                  <Text style={{ color: theme.colors.danger, fontSize: 11 }}>{limitNote}</Text>
                ) : null}

                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 2 }}>
                  Quick picks
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {MISSIONS.filter((mission) => !draft.missions.includes(mission.id))
                    .slice(0, 4)
                    .map((mission) => (
                      <Chip
                        key={mission.id}
                        label={`${mission.emoji} ${mission.name}`}
                        onPress={() => toggleMission(mission.id)}
                      />
                    ))}
                </View>

                <Pressable onPress={() => setCatalogOpen(true)} style={{ paddingVertical: 6 }}>
                  <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>
                    See all {MISSIONS.length} missions ›
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>

          {/* Difficulty only matters for missions that use it. */}
          {showDifficulty ? (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Label>Difficulty</Label>
                <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                  {selectedMissions.length > 1 ? "Applies to every mission" : "For this mission"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {([1, 2, 3] as Difficulty[]).map((level) => {
                  const selected = draft.difficulty === level;
                  return (
                    <Pressable
                      key={level}
                      onPress={() => patch({ difficulty: level })}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? theme.colors.accentText : theme.colors.textSoft,
                          fontWeight: "700",
                          fontSize: 12,
                        }}
                      >
                        {DIFFICULTY_NAMES[level]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Sound: one row, then its own screen. */}
          <View style={{ gap: 8 }}>
            <Label>Alarm sound</Label>
            <Pressable
              onPress={() => setSoundOpen(true)}
              style={{
                backgroundColor: theme.colors.surface,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: theme.colors.border,
                paddingHorizontal: 14,
                paddingVertical: 13,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Text style={{ fontSize: 16 }}>🔔</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "700" }}>
                  {soundName(draft.sound)}
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
                  Tap to change or add a sound
                </Text>
              </View>
              <Text style={{ color: theme.colors.accent, fontSize: 16 }}>›</Text>
            </Pressable>
          </View>

          {/* Everything else waits here. */}
          <View style={{ gap: 10 }}>
            <Pressable
              onPress={() => setAdvancedOpen((value) => !value)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: theme.colors.border,
              }}
            >
              <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800" }}>
                Advanced options
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>
                {advancedOpen ? "Hide ▴" : "Snooze, volume, check ▾"}
              </Text>
            </Pressable>

            {advancedOpen ? (
              <View style={{ gap: 12 }}>
                <View style={{ gap: 6 }}>
                  <Label>Snooze length</Label>
                  <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
                    {[0, 5, 10, 15, 20].map((value) => (
                      <Chip
                        key={value}
                        label={value === 0 ? "Off" : `${value} min`}
                        selected={draft.snoozeMin === value}
                        onPress={() =>
                          patch({
                            snoozeMin: value,
                            snoozeLimit: value === 0 ? 0 : Math.max(1, draft.snoozeLimit),
                          })
                        }
                      />
                    ))}
                  </View>
                  {draft.snoozeMin > 0 ? (
                    <>
                      <Label>Snoozes allowed</Label>
                      <View style={{ flexDirection: "row", gap: 5 }}>
                        {[1, 2, 3, 5].map((value) => (
                          <Chip
                            key={value}
                            label={String(value)}
                            selected={draft.snoozeLimit === value}
                            onPress={() => patch({ snoozeLimit: value })}
                          />
                        ))}
                      </View>
                    </>
                  ) : (
                    <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                      The mission must be finished in one go.
                    </Text>
                  )}
                </View>

                <Divider />

                <ToggleRow
                  title="Volume ramp"
                  subtitle="Start quiet and get louder over about 15 seconds."
                  value={draft.ramp && !draft.loud}
                  disabled={draft.loud}
                  onChange={(ramp) => patch({ ramp })}
                />
                <ToggleRow
                  title="Extra-loud alarm"
                  subtitle="Ramp to maximum and hold the media volume. Off by default."
                  value={draft.loud}
                  onChange={(loud) => patch({ loud, ramp: loud ? true : draft.ramp })}
                />

                {/* Wake-up Check: the premium feature. */}
                <View
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: theme.colors.border,
                    paddingTop: 10,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 13 }}>
                          Wake-up Check
                        </Text>
                        {pro ? null : (
                          <Text
                            style={{
                              color: theme.colors.accentText,
                              backgroundColor: theme.colors.accent,
                              fontSize: 9,
                              fontWeight: "800",
                              paddingHorizontal: 6,
                              paddingVertical: 1,
                              borderRadius: 999,
                            }}
                          >
                            PRO
                          </Text>
                        )}
                      </View>
                      <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 15 }}>
                        Types a quote minutes after you stop the alarm, so you do not fall back to sleep.
                      </Text>
                    </View>
                    <Switch
                      value={draft.wakeCheck}
                      onValueChange={(value) => {
                        if (value && !pro) {
                          setWakeInfo(true);
                          return;
                        }
                        if (value) {
                          setQuoteDraft(draft.wakeQuote ?? QUOTES[0].id);
                          setQuoteOpen(true);
                          return;
                        }
                        patch({ wakeCheck: false });
                      }}
                      trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                      thumbColor={draft.wakeCheck ? theme.colors.accentText : theme.colors.muted}
                    />
                  </View>
                  {!pro ? (
                    <Pressable onPress={() => setWakeInfo(true)} hitSlop={6}>
                      <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                        What is Wake-up Check?
                      </Text>
                    </Pressable>
                  ) : null}
                  {draft.wakeCheck ? (
                    <View style={{ gap: 6 }}>
                      <Pressable
                        onPress={() => {
                          setQuoteDraft(draft.wakeQuote ?? QUOTES[0].id);
                          setQuoteOpen(true);
                        }}
                        style={{
                          borderRadius: 12,
                          borderWidth: 1,
                          borderColor: theme.colors.border,
                          backgroundColor: theme.colors.surfaceAlt,
                          padding: 10,
                          gap: 3,
                        }}
                      >
                        <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.2, fontWeight: "800" }}>
                          QUOTE TO TYPE
                        </Text>
                        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                          “{quoteById(draft.wakeQuote).text}”
                        </Text>
                        <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800" }}>
                          Change quote
                        </Text>
                      </Pressable>
                      <View style={{ flexDirection: "row", gap: 5, flexWrap: "wrap" }}>
                        {[1, 2, 3, 5, 10].map((delay) => (
                          <Chip
                            key={delay}
                            label={`+${delay} min`}
                            selected={draft.checkDelay === delay}
                            onPress={() => patch({ checkDelay: delay })}
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>

          {!isNew ? (
            <Button title="Delete alarm" variant="danger" onPress={() => onDelete(draft.id)} />
          ) : null}
        </ScrollView>

        {/* One obvious save action, always in reach of one hand. */}
        <View
          style={{
            padding: 16,
            paddingTop: 10,
            paddingBottom: Math.max(insets.bottom, 16),
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.bg,
            gap: 6,
          }}
        >
          {dupWarn ? (
            <Text style={{ color: theme.colors.danger, fontSize: 11 }}>
              Another alarm already rings at this time. Tap Save again to keep both.
            </Text>
          ) : null}
          <Button title={isNew ? "Save alarm" : "Save changes"} onPress={save} />
          <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center" }}>
            Saved alarms are on and ring on this phone.
          </Text>
        </View>

        <SoundPicker
          visible={soundOpen}
          sound={draft.sound}
          pro={pro}
          onPick={(id) => patch({ sound: id })}
          onAddCustomSound={onAddCustomSound}
          onRemoveCustomSound={onRemoveCustomSound}
          onClose={() => setSoundOpen(false)}
          onUpgrade={onUpgrade}
        />

        {/* Full mission catalogue, opened by "See all missions". */}
        <Modal visible={catalogOpen} animationType="slide" onRequestClose={() => setCatalogOpen(false)}>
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
              <Pressable onPress={() => setCatalogOpen(false)} hitSlop={12}>
                <Text style={{ color: theme.colors.textSoft, fontSize: 13 }}>Back</Text>
              </Pressable>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 15 }}>
                All missions
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>{limit} max</Text>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 8 }}>
              <Text style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>
                Tap Add to put a mission on this alarm. Tap Preview to try it before you choose.
              </Text>
              {MISSION_CATEGORIES.map((category) => (
                <View key={category.name} style={{ gap: 8, marginTop: 4 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                    <Text style={{ fontSize: 15 }}>{category.icon}</Text>
                    <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "900", flex: 1 }}>
                      {category.name}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                      {missionsByCategory(category.name).length}
                    </Text>
                  </View>
                  <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: -5 }}>{category.note}</Text>
                  {missionsByCategory(category.name).map((mission) => {
                const chosen = draft.missions.includes(mission.id);
                return (
                  <View
                    key={mission.id}
                    style={{
                      backgroundColor: theme.colors.surface,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: chosen ? theme.colors.accent : theme.colors.border,
                      padding: 12,
                      gap: 6,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text style={{ fontSize: 18 }}>{mission.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800" }}>
                          {mission.name}
                        </Text>
                        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                          {missionCategory(mission)}
                          {mission.sensor ? " · uses a phone sensor" : ""}
                          {mission.usesDifficulty === false ? "" : " · has difficulty levels"}
                        </Text>
                      </View>
                      <Pressable onPress={() => setMissionInfo(mission)} hitSlop={6}>
                        <Text style={{ color: theme.colors.accent, fontSize: 11, fontWeight: "800" }}>
                          Preview
                        </Text>
                      </Pressable>
                    </View>
                    <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 17 }}>
                      {mission.blurb}
                    </Text>
                    <Button
                      title={chosen ? "Remove from alarm" : "Add to alarm"}
                      compact
                      variant={chosen ? "ghost" : "soft"}
                      onPress={() => toggleMission(mission.id)}
                    />
                  </View>
                );
                  })}
                </View>
              ))}
            </ScrollView>
          </SafeAreaView>
        </Modal>

        {/* What the mission asks, shown before it is added. */}
        <Modal visible={missionInfo !== null} animationType="fade" transparent onRequestClose={() => setMissionInfo(null)}>
          <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.55)" }}>
            <View
              style={{
                backgroundColor: theme.colors.bg,
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                borderTopWidth: 1,
                borderColor: theme.colors.border,
                padding: 20,
                paddingBottom: 34,
                gap: 10,
                maxHeight: "88%",
              }}
            >
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={{ fontSize: 26 }}>{missionInfo?.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.text, fontSize: 19, fontWeight: "900" }}>
                      {missionInfo?.name}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                      {missionInfo ? missionCategory(missionInfo) : ""} mission{missionInfo?.sensor ? " · uses a phone sensor" : ""}
                    </Text>
                  </View>
                  <Pressable onPress={() => setMissionInfo(null)} hitSlop={12}>
                    <Text style={{ color: theme.colors.muted, fontSize: 22 }}>×</Text>
                  </Pressable>
                </View>

                {missionInfo ? <MissionPreview id={missionInfo.id} /> : null}

                <View
                  style={{
                    backgroundColor: theme.colors.surface,
                    borderRadius: 14,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    padding: 14,
                    gap: 6,
                  }}
                >
                  <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.4, fontWeight: "800" }}>
                    HOW IT PLAYS
                  </Text>
                  <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 20 }}>
                    {missionInfo?.how}
                  </Text>
                </View>

                <Button
                  title={
                    missionInfo && draft.missions.includes(missionInfo.id)
                      ? "Remove from this alarm"
                      : "Add to this alarm"
                  }
                  variant={missionInfo && draft.missions.includes(missionInfo.id) ? "danger" : "primary"}
                  onPress={() => {
                    if (!missionInfo) return;
                    toggleMission(missionInfo.id);
                    setMissionInfo(null);
                  }}
                />
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Wake-up Check explainer for free users. It is a plain overlay, so it
            never fights with the full-screen sound screen for the top layer. */}
        {wakeInfo ? (
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 40,
              elevation: 40,
              justifyContent: "center",
              padding: 22,
              backgroundColor: "rgba(0,0,0,0.6)",
            }}
          >
            <View
              style={{
                backgroundColor: theme.colors.bg,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: theme.colors.border,
                padding: 20,
                gap: 10,
              }}
            >
              <Text style={{ color: theme.colors.accent, fontSize: 10, letterSpacing: 1.6, fontWeight: "800" }}>
                REAWAKE PRO
              </Text>
              <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: "900" }}>
                {WAKE_CHECK_FEATURE.title}
              </Text>
              <Text style={{ color: theme.colors.textSoft, fontSize: 13, lineHeight: 20 }}>
                {WAKE_CHECK_FEATURE.what}
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>
                {WAKE_CHECK_FEATURE.why}
              </Text>
              <Button
                title="See Pro"
                onPress={() => {
                  setWakeInfo(false);
                  onUpgrade();
                }}
              />
              <Button title="Not now" variant="ghost" onPress={() => setWakeInfo(false)} />
            </View>
          </View>
        ) : null}

        {/* Quote picker, opened when the wake-up check turns on. */}
        <Modal animationType="slide" visible={quoteOpen} onRequestClose={() => setQuoteOpen(false)}>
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
              <Pressable onPress={() => setQuoteOpen(false)} hitSlop={12}>
                <Text style={{ color: theme.colors.textSoft, fontSize: 13 }}>Cancel</Text>
              </Pressable>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 14 }}>
                Wake-up quote
              </Text>
              <View style={{ width: 44 }} />
            </View>
            <Text style={{ color: theme.colors.muted, fontSize: 12, paddingHorizontal: 16, lineHeight: 18 }}>
              After you stop the alarm, you must type this line. Pick one that wakes you up.
            </Text>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 6, paddingBottom: 40 }}>
              {QUOTES.map((quote) => {
                const selected = quoteDraft === quote.id;
                return (
                  <Pressable
                    key={quote.id}
                    onPress={() => setQuoteDraft(quote.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      paddingVertical: 11,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: selected ? theme.colors.accent : theme.colors.border,
                      backgroundColor: selected ? theme.colors.accentSoft : theme.colors.surface,
                    }}
                  >
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 13, lineHeight: 19 }}>
                      {quote.text}
                    </Text>
                    <Text style={{ color: theme.colors.accent, fontWeight: "900", fontSize: 13 }}>
                      {selected ? "✓" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <View style={{ padding: 16 }}>
              <Button
                title="Use this quote"
                onPress={() => {
                  patch({ wakeCheck: true, wakeQuote: quoteDraft });
                  setQuoteOpen(false);
                }}
              />
            </View>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
  disabled,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, opacity: disabled ? 0.5 : 1 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 13 }}>{title}</Text>
        <Text style={{ color: theme.colors.muted, fontSize: 11, lineHeight: 15 }}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
        thumbColor={value ? theme.colors.accentText : theme.colors.muted}
      />
    </View>
  );
}
