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
  missionTargetRange,
  missionLimit,
  missionsByCategory,
  type MissionInfo,
} from "../missions/catalog";
import { randomQuote } from "../lib/quotes";
import { soundName } from "../lib/sounds";
import { WAKE_CHECK_FEATURE } from "../lib/premium";
import { DAY_SHORT, clampTime, repeatLabel } from "../lib/time";
import { useTheme } from "../theme";
import { SoundPicker } from "./SoundPicker";
import type { Alarm, CustomSoundEntry, Difficulty, MissionId } from "../types";

const REPEAT_PRESETS: { label: string; days: number[] }[] = [
  { label: "Once", days: [] },
  { label: "Weekdays", days: [1, 2, 3, 4, 5] },
  { label: "Weekends", days: [0, 6] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

const DIFFICULTY_NAMES = { 1: "Easy", 2: "Medium", 3: "Hard" } as const;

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
      ? "No mission · stop with one tap"
      : selectedMissions.length === 1
        ? selectedMissions[0].name
        : `${selectedMissions[0].name} +${selectedMissions.length - 1}`;

  const save = () => {
    if (duplicate && !dupWarn) {
      setDupWarn(true);
      return;
    }
    const time = clampTime(draft.hour, draft.minute);
    onSave({
      ...draft,
      hour: time.hour,
      minute: time.minute,
      label: draft.label.trim(),
      missions: draft.missions,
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
              testID="alarm-label"
              placeholder="Wake"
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
                <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                  Must finish it to stop the alarm.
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
              <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                {draft.difficulty === 1 ? "Easy: shorter counts and simpler patterns." : draft.difficulty === 2 ? "Medium: standard counts." : "Hard: longer counts and faster checks."}
              </Text>
            </View>
          ) : null}

          {selectedMissions.some((m) => missionTargetRange(m.id)) ? (
            <View style={{ gap: 8 }}>
              <Label>Mission targets</Label>
              {selectedMissions.map((mission) => {
                const range = missionTargetRange(mission.id);
                if (!range) return null;
                const value = draft.missionTargets?.[mission.id] ?? range.defaultValue;
                return (
                  <View key={mission.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ flex: 1, color: theme.colors.text, fontSize: 12 }}>
                      {mission.emoji} {mission.name}
                    </Text>
                    <Pressable
                      onPress={() =>
                        patch({
                          missionTargets: {
                            ...(draft.missionTargets ?? {}),
                            [mission.id]: Math.max(range.min, value - 1),
                          },
                        })
                      }
                    >
                      <Text style={{ color: theme.colors.accent, fontSize: 18, fontWeight: "800" }}>-</Text>
                    </Pressable>
                    <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "800", minWidth: 36, textAlign: "center" }}>
                      {value}
                    </Text>
                    <Pressable
                      onPress={() =>
                        patch({
                          missionTargets: {
                            ...(draft.missionTargets ?? {}),
                            [mission.id]: Math.min(range.max, value + 1),
                          },
                        })
                      }
                    >
                      <Text style={{ color: theme.colors.accent, fontSize: 18, fontWeight: "800" }}>+</Text>
                    </Pressable>
                  </View>
                );
              })}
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
                <Text style={{ color: theme.colors.muted, fontSize: 10.5, marginTop: 1 }}>
                  Tap to change or add a sound.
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
                  ) : (null)}
                </View>

                <Divider />

                <ToggleRow
                  title="Volume ramp"
                  subtitle="Quiet start, louder over 15 seconds."
                  value={draft.ramp && !draft.loud}
                  disabled={draft.loud}
                  onChange={(ramp) => patch({ ramp })}
                />
                <ToggleRow
                  title="Extra-loud"
                  subtitle="Max volume, held until you stop it."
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
                        <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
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
                        A random quote, shown after you dismiss.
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
                          patch({ wakeCheck: true, wakeQuote: randomQuote().id });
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
                      <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
                        The quote is random for each alarm. It cannot be chosen.
                      </Text>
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

          {/* Lock alarm: app-level guard for the minutes before a ring. */}
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: draft.lockEnabled ? theme.colors.accent : theme.colors.border,
              padding: 14,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ fontSize: 18 }}>🔒</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.colors.text, fontSize: 13.5, fontWeight: "800" }}>
                  Lock alarm
                </Text>
                <Text style={{ color: theme.colors.muted, fontSize: 10.5 }}>
                  No off or edit before it rings.
                </Text>
              </View>
              <Switch
                value={draft.lockEnabled === true}
                onValueChange={(lockEnabled) => patch({ lockEnabled })}
                trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                thumbColor={draft.lockEnabled ? theme.colors.accentText : theme.colors.muted}
                testID="alarm-lock-switch"
              />
            </View>
            {draft.lockEnabled ? (
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                {[5, 10, 15, 30].map((minutes) => (
                  <Chip
                    key={minutes}
                    label={`${minutes} min`}
                    selected={(draft.lockMinutes ?? 10) === minutes}
                    onPress={() => patch({ lockMinutes: minutes })}
                  />
                ))}
              </View>
            ) : null}
            <Text style={{ color: theme.colors.muted, fontSize: 10, lineHeight: 14 }}>
              Stops changes in ReWakey. The phone power button stays yours.
            </Text>
          </View>

          {!isNew ? (
            <Button title="Delete" variant="danger" onPress={() => onDelete(draft.id)} />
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
                REWAKEY PRO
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
