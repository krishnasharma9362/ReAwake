import { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Card, Chip, FadeIn, Label, ScreenHeader } from "../components/ui";
import { TimeWheel } from "../components/Wheel";
import { DAY_NAMES, DAY_SHORT, id, pad } from "../lib/time";
import { newClass } from "../store";
import { useTheme, type Theme } from "../theme";
import type { ClassEntry } from "../types";

const REMIND_OPTIONS = [0, 5, 10, 15, 30];

/** Subject colours. They sit on the rail of each class, so days read at a glance. */
const TONES = ["#5FE3C0", "#8FB6FF", "#FF9A5A", "#C9A5FF", "#F5C36B", "#7ED9A7"];

function toneFor(subject: string): string {
  if (!subject) return TONES[0];
  let sum = 0;
  for (let index = 0; index < subject.length; index += 1) sum += subject.charCodeAt(index);
  return TONES[sum % TONES.length];
}

function minutesOf(entry: ClassEntry): number {
  return entry.hour * 60 + entry.minute;
}

function gapLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
}

export function TimetableScreen({
  entries,
  onSave,
  onDelete,
  onToggle,
}: {
  entries: ClassEntry[];
  onSave: (entry: ClassEntry) => void;
  onDelete: (entryId: string) => void;
  onToggle: (entryId: string) => void;
}) {
  const theme = useTheme();
  const [now, setNow] = useState(() => new Date());
  const [day, setDay] = useState(new Date().getDay());
  const [editing, setEditing] = useState<ClassEntry | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  // A light tick keeps the "in X minutes" line honest.
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 2600);
    return () => clearTimeout(timer);
  }, [flash]);

  const byDay = useMemo(
    () =>
      DAY_NAMES.map((_, index) =>
        entries
          .filter((entry) => entry.day === index)
          .sort((a, b) => minutesOf(a) - minutesOf(b)),
      ),
    [entries],
  );

  const dayEntries = byDay[day];
  const weekCount = entries.length;
  const onCount = entries.filter((entry) => entry.enabled).length;
  const totalMinutes = entries.reduce(
    (sum, entry) => sum + entry.remindBefore,
    0,
  );

  // The next class in the coming seven days, so a Sunday still looks useful.
  const next = useMemo(() => {
    for (let offset = 0; offset <= 7; offset += 1) {
      const target = (now.getDay() + offset) % 7;
      for (const entry of byDay[target]) {
        if (!entry.enabled) continue;
        const at = new Date(now);
        at.setDate(now.getDate() + offset);
        at.setHours(entry.hour, entry.minute, 0, 0);
        if (at.getTime() <= now.getTime()) continue;
        return { entry, at, target, offset };
      }
    }
    return null;
  }, [byDay, now]);

  const busiest = useMemo(() => {
    let bestDay = 0;
    let best = -1;
    byDay.forEach((list, index) => {
      if (list.length > best) {
        best = list.length;
        bestDay = index;
      }
    });
    return best > 0 ? { day: bestDay, count: best } : null;
  }, [byDay]);

  const copyDay = (to: number) => {
    const list = byDay[day];
    if (list.length === 0) return;
    list.forEach((entry) => onSave({ ...entry, id: id(), day: to }));
    setCopyOpen(false);
    setDay(to);
    setFlash(`Copied ${list.length} class${list.length === 1 ? "" : "es"} to ${DAY_NAMES[to]}.`);
  };

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 130, gap: 14 }}
      showsVerticalScrollIndicator={false}
    >
      <FadeIn>
        <ScreenHeader
          title="Timetable"
          subtitle="Your week, with a reminder before each class."
        />
      </FadeIn>

      {flash ? (
        <View
          style={{
            backgroundColor: theme.colors.accentSoft,
            borderRadius: 12,
            paddingVertical: 9,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: theme.colors.accent,
          }}
        >
          <Text style={{ color: theme.colors.text, fontSize: 12, fontWeight: "700" }}>{flash}</Text>
        </View>
      ) : null}

      {/* Next class, so the screen answers "what is coming" at a glance. */}
      <FadeIn delay={40}>
        <Card glow style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: next ? theme.colors.accent : theme.colors.muted,
              }}
            />
            <Label>{next ? "Next class" : "Week"}</Label>
            <View style={{ flex: 1 }} />
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {onCount} of {weekCount} reminders on
            </Text>
          </View>

          {next ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: 26,
                    fontWeight: "800",
                    letterSpacing: -0.6,
                    flex: 1,
                  }}
                  numberOfLines={1}
                >
                  {next.entry.subject || "Class"}
                </Text>
                <Text
                  style={{
                    color: toneFor(next.entry.subject),
                    fontSize: 15,
                    fontWeight: "800",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {pad(next.entry.hour)}:{pad(next.entry.minute)}
                </Text>
              </View>
              <Text style={{ color: theme.colors.textSoft, fontSize: 12 }}>
                {next.offset === 0 ? "Today" : next.offset === 1 ? "Tomorrow" : DAY_NAMES[next.target]}
                {next.entry.room ? ` · Room ${next.entry.room}` : ""} · in{" "}
                {gapLabel(Math.max(1, Math.round((next.at.getTime() - now.getTime()) / 60_000)))}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Button
                  title={`Open ${DAY_NAMES[next.target].slice(0, 3)}`}
                  variant="soft"
                  compact
                  onPress={() => setDay(next.target)}
                />
                <Text style={{ color: theme.colors.muted, fontSize: 11, flex: 1 }}>
                  {next.entry.remindBefore > 0
                    ? `Reminder ${next.entry.remindBefore} min before`
                    : "Reminder at the start"}
                </Text>
              </View>
            </>
          ) : (
            <Text style={{ color: theme.colors.textSoft, fontSize: 12, lineHeight: 18 }}>
              No classes left this week. Add one and the reminder comes on its own.
            </Text>
          )}
        </Card>
      </FadeIn>

      {/* Day picker with the number of classes in each day. */}
      <FadeIn delay={70}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {DAY_SHORT.map((label, index) => {
            const active = day === index;
            const count = byDay[index].length;
            return (
              <Pressable
                key={index}
                onPress={() => setDay(index)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 12,
                  alignItems: "center",
                  gap: 3,
                  backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: active ? theme.colors.accent : theme.colors.border,
                }}
              >
                <Text
                  style={{
                    color: active ? theme.colors.accentText : theme.colors.textSoft,
                    fontWeight: "800",
                    fontSize: 13,
                  }}
                >
                  {label}
                </Text>
                <View style={{ flexDirection: "row", gap: 2 }}>
                  {Array.from({ length: Math.min(3, count) }, (_, dot) => (
                    <View
                      key={dot}
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: active ? theme.colors.accentText : theme.colors.accent,
                      }}
                    />
                  ))}
                  {count === 0 ? (
                    <View
                      style={{
                        width: 3,
                        height: 3,
                        borderRadius: 2,
                        backgroundColor: active ? theme.colors.accentText : theme.colors.border,
                      }}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </FadeIn>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Label>
          {DAY_NAMES[day]} · {dayEntries.length} class{dayEntries.length === 1 ? "" : "es"}
        </Label>
        <Pressable onPress={() => setEditing({ ...newClass(), day })} hitSlop={8}>
          <Text style={{ color: theme.colors.accent, fontSize: 12, fontWeight: "800" }}>+ Add</Text>
        </Pressable>
      </View>

      {dayEntries.length === 0 ? (
        <Card style={{ alignItems: "center", gap: 6, paddingVertical: 22 }}>
          <Text style={{ fontSize: 26 }}>🎓</Text>
          <Text style={{ color: theme.colors.text, fontWeight: "700" }}>
            No classes on {DAY_NAMES[day]}
          </Text>
          <Text style={{ color: theme.colors.muted, fontSize: 12, textAlign: "center" }}>
            A free day. Add a class if your timetable changed.
          </Text>
          <Button
            title="Add a class"
            variant="soft"
            compact
            onPress={() => setEditing({ ...newClass(), day })}
          />
        </Card>
      ) : (
        <View style={{ gap: 8 }}>
          {dayEntries.map((entry, index) => {
            const previous = dayEntries[index - 1];
            const gap = previous ? minutesOf(entry) - minutesOf(previous) : 0;
            const showNow =
              day === now.getDay() &&
              minutesOf(entry) > nowMinutes &&
              (!previous || minutesOf(previous) <= nowMinutes);
            const tone = toneFor(entry.subject);
            return (
              <View key={entry.id} style={{ gap: 6 }}>
                {showNow ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 2 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.colors.accent }} />
                    <Text style={{ color: theme.colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1 }}>
                      NOW {pad(now.getHours())}:{pad(now.getMinutes())}
                    </Text>
                    <View style={{ flex: 1, height: 1, backgroundColor: theme.colors.accentSoft }} />
                  </View>
                ) : null}

                {gap >= 60 ? (
                  <Text style={{ color: theme.colors.muted, fontSize: 10, paddingLeft: 4 }}>
                    {gapLabel(gap)} free before this class
                  </Text>
                ) : null}

                <Pressable
                  onPress={() => setEditing({ ...entry })}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    backgroundColor: theme.colors.surface,
                    borderRadius: 16,
                    padding: 12,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    opacity: entry.enabled ? 1 : 0.55,
                  }}
                >
                  <View
                    style={{
                      width: 4,
                      alignSelf: "stretch",
                      borderRadius: 4,
                      backgroundColor: entry.enabled ? tone : theme.colors.border,
                    }}
                  />
                  <View style={{ width: 52 }}>
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontSize: 18,
                        fontWeight: "800",
                        fontVariant: ["tabular-nums"],
                        letterSpacing: -0.4,
                      }}
                    >
                      {pad(entry.hour)}:{pad(entry.minute)}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 10 }}>
                      {entry.remindBefore > 0 ? `-${entry.remindBefore} min` : "at start"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: theme.colors.text, fontWeight: "700", fontSize: 14 }}>
                      {entry.subject || "Class"}
                    </Text>
                    <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
                      {entry.room ? `Room ${entry.room}` : "No room"} · tap to edit
                    </Text>
                  </View>
                  <Switch
                    value={entry.enabled}
                    onValueChange={() => onToggle(entry.id)}
                    trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                    thumbColor={entry.enabled ? theme.colors.accentText : theme.colors.muted}
                  />
                </Pressable>
              </View>
            );
          })}

          <View style={{ flexDirection: "row", gap: 8, marginTop: 2 }}>
            <Button
              title="＋ Add a class"
              onPress={() => setEditing({ ...newClass(), day })}
              style={{ flex: 1 }}
            />
            <Button title="Copy day" variant="ghost" onPress={() => setCopyOpen(true)} />
          </View>
        </View>
      )}

      {/* Week board: every day with its classes in one card. */}
      <FadeIn delay={110}>
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Label>Your week</Label>
            <Text style={{ color: theme.colors.muted, fontSize: 11 }}>
              {weekCount} class{weekCount === 1 ? "" : "es"}
            </Text>
          </View>

          <View style={{ gap: 7 }}>
            {DAY_NAMES.map((name, index) => {
              const list = byDay[index];
              const active = index === day;
              const width = busiest ? Math.max(6, (list.length / busiest.count) * 100) : 0;
              return (
                <Pressable
                  key={name}
                  onPress={() => setDay(index)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
                >
                  <Text
                    style={{
                      width: 30,
                      color: active ? theme.colors.accent : theme.colors.textSoft,
                      fontSize: 11,
                      fontWeight: "800",
                    }}
                  >
                    {name.slice(0, 3)}
                  </Text>
                  <View
                    style={{
                      flex: 1,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: theme.colors.ringTrack,
                      overflow: "hidden",
                    }}
                  >
                    {list.length > 0 ? (
                      <View
                        style={{
                          width: `${width}%`,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: active ? theme.colors.accent : theme.colors.accentAlt,
                          opacity: active ? 1 : 0.75,
                        }}
                      />
                    ) : null}
                  </View>
                  <Text style={{ width: 74, textAlign: "right", color: theme.colors.muted, fontSize: 10 }}>
                    {list.length === 0
                      ? "free"
                      : list.length === 1
                        ? `${pad(list[0].hour)}:${pad(list[0].minute)}`
                        : `${list.length} classes`}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: theme.colors.border,
              marginVertical: 2,
            }}
          />

          <View style={{ flexDirection: "row", gap: 8 }}>
            <MiniStat label="On" value={`${onCount}`} />
            <MiniStat label="Busiest" value={busiest ? DAY_NAMES[busiest.day].slice(0, 3) : "—"} />
            <MiniStat
              label="Earliest"
              value={
                [...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0]
                  ? `${pad([...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0].hour)}:${pad(
                      [...entries].sort((a, b) => minutesOf(a) - minutesOf(b))[0].minute,
                    )}`
                  : "—"
              }
            />
            <MiniStat label="Reminders" value={totalMinutes > 0 ? "on" : "—"} />
          </View>
        </Card>
      </FadeIn>

      {entries.length === 0 ? (
        <Card style={{ gap: 8 }}>
          <Label>Start fast</Label>
          <Text style={{ color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>
            Add one of these, then change the time and room.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {["Maths", "Science", "English", "Computer"].map((subject) => (
              <Chip
                key={subject}
                label={`${subject} · 09:00`}
                onPress={() =>
                  onSave({ ...newClass(), subject, hour: 9, minute: 0, day })
                }
              />
            ))}
          </View>
        </Card>
      ) : null}

      {editing ? (
        <ClassEditor
          entry={editing}
          onClose={() => setEditing(null)}
          onSave={(entry) => {
            onSave(entry);
            setEditing(null);
            setFlash(`${entry.subject || "Class"} saved.`);
          }}
          onDelete={(entryId) => {
            onDelete(entryId);
            setEditing(null);
            setFlash("Class deleted.");
          }}
        />
      ) : null}

      {copyOpen ? (
        <Modal animationType="fade" transparent visible onRequestClose={() => setCopyOpen(false)}>
          <Pressable
            onPress={() => setCopyOpen(false)}
            style={{
              flex: 1,
              backgroundColor: theme.colors.overlay,
              justifyContent: "flex-end",
            }}
          >
            <View
              style={{
                backgroundColor: theme.colors.bg,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                padding: 18,
                gap: 12,
              }}
            >
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 16 }}>
                Copy {DAY_NAMES[day]} to
              </Text>
              <Text style={{ color: theme.colors.muted, fontSize: 12 }}>
                {`The same ${dayEntries.length} class${dayEntries.length === 1 ? " goes" : "es go"} on the day you pick.`}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {DAY_NAMES.map((name, index) =>
                  index === day ? null : (
                    <Chip key={name} label={name.slice(0, 3)} onPress={() => copyDay(index)} />
                  ),
                )}
              </View>
              <Button title="Close" variant="ghost" onPress={() => setCopyOpen(false)} />
            </View>
          </Pressable>
        </Modal>
      ) : null}
    </ScrollView>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.1, fontWeight: "800" }}>
        {label.toUpperCase()}
      </Text>
      <Text style={{ color: theme.colors.text, fontSize: 14, fontWeight: "800", marginTop: 2 }}>
        {value}
      </Text>
    </View>
  );
}

const SUBJECTS = ["Maths", "Science", "English", "History", "Computer", "Hindi"];

function ClassEditor({
  entry,
  onClose,
  onSave,
  onDelete,
}: {
  entry: ClassEntry;
  onClose: () => void;
  onSave: (entry: ClassEntry) => void;
  onDelete: (entryId: string) => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState<ClassEntry>({ ...entry });
  const patch = (update: Partial<ClassEntry>) => setDraft((current) => ({ ...current, ...update }));

  return (
    <Modal animationType="slide" visible transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: theme.colors.overlay, justifyContent: "flex-end" }}>
        <SafeAreaView
          style={{
            backgroundColor: theme.colors.bg,
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            maxHeight: "90%",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              borderRadius: 2,
              backgroundColor: theme.colors.border,
              marginTop: 8,
            }}
          />
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: theme.colors.text, fontWeight: "800", fontSize: 16 }}>
                {entry.subject ? "Edit class" : "New class"}
              </Text>
              <Pressable onPress={onClose} hitSlop={10}>
                <Text style={{ color: theme.colors.muted, fontSize: 20 }}>×</Text>
              </Pressable>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Subject</Label>
              <TextInput
                value={draft.subject}
                onChangeText={(subject) => patch({ subject })}
                placeholder="Maths, Biology, English…"
                placeholderTextColor={theme.colors.muted}
                style={inputStyle(theme)}
              />
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                {SUBJECTS.map((subject) => (
                  <Chip
                    key={subject}
                    label={subject}
                    selected={draft.subject === subject}
                    onPress={() => patch({ subject })}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Room (optional)</Label>
              <TextInput
                value={draft.room}
                onChangeText={(room) => patch({ room })}
                placeholder="B12"
                placeholderTextColor={theme.colors.muted}
                style={inputStyle(theme)}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Label>Day</Label>
              <View style={{ flexDirection: "row", gap: 5 }}>
                {DAY_SHORT.map((label, index) => {
                  const active = draft.day === index;
                  return (
                    <Pressable
                      key={index}
                      onPress={() => patch({ day: index })}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        borderRadius: 9,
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
                          fontSize: 12,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Label>Start time</Label>
              <TimeWheel
                hour={draft.hour}
                minute={draft.minute}
                onChange={(hour, minute) => patch({ hour, minute })}
                compact
              />
            </View>

            <View style={{ gap: 6 }}>
              <Label>Remind me</Label>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
                {REMIND_OPTIONS.map((value) => {
                  const active = draft.remindBefore === value;
                  return (
                    <Pressable
                      key={value}
                      onPress={() => patch({ remindBefore: value })}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                        backgroundColor: active ? theme.colors.accent : theme.colors.surface,
                        borderWidth: 1,
                        borderColor: active ? theme.colors.accent : theme.colors.border,
                      }}
                    >
                      <Text
                        style={{
                          color: active ? theme.colors.accentText : theme.colors.textSoft,
                          fontWeight: "700",
                          fontSize: 12,
                        }}
                      >
                        {value === 0 ? "At start" : `${value} min before`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <Text style={{ color: theme.colors.text, fontWeight: "700", flex: 1, fontSize: 14 }}>
                Reminder on
              </Text>
              <Switch
                value={draft.enabled}
                onValueChange={(enabled) => patch({ enabled })}
                trackColor={{ false: theme.colors.ringTrack, true: theme.colors.accent }}
                thumbColor={draft.enabled ? theme.colors.accentText : theme.colors.muted}
              />
            </View>

            <Button title="Save class" onPress={() => onSave(draft)} />
            {entry.subject ? (
              <Button title="Delete class" variant="danger" onPress={() => onDelete(draft.id)} />
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function inputStyle(theme: Theme) {
  return {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    color: theme.colors.text,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
  };
}
