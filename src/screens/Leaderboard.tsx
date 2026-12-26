import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Card, Label } from "../components/ui";
import { dateKey, pad, streakFrom } from "../lib/time";
import { useTheme } from "../theme";
import type { FocusEntry, WakeLog } from "../types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MEDALS = ["🥇", "🥈", "🥉"];

/** Wake-ups are worth more, because getting up is the hard part. */
function wakePoints(entry: WakeLog | null): number {
  if (!entry) return 0;
  const at = new Date(entry.at);
  const early = at.getHours() < 7 || (at.getHours() === 7 && at.getMinutes() === 0);
  return 10 + (early ? 5 : 0);
}

function focusPoints(minutes: number): number {
  return Math.floor(minutes / 10);
}

export function Leaderboard({
  visible,
  log,
  focusLog,
  onClose,
}: {
  visible: boolean;
  log: WakeLog[];
  focusLog: FocusEntry[];
  onClose: () => void;
}) {
  const theme = useTheme();
  const now = new Date();
  const streak = streakFrom(log);

  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(now);
    day.setDate(now.getDate() - (6 - index));
    const key = dateKey(day);
    const wake = log.find((entry) => entry.date === key) ?? null;
    const focus = focusLog
      .filter((entry) => dateKey(new Date(entry.at)) === key)
      .reduce((sum, entry) => sum + entry.minutes, 0);
    return {
      key,
      label: DAY_NAMES[day.getDay()],
      date: day,
      wake,
      focus,
      points: wakePoints(wake) + focusPoints(focus),
    };
  });

  const board = [...days].sort((a, b) => b.points - a.points || a.date.getTime() - b.date.getTime());
  const weekWake = days.reduce((sum, day) => sum + wakePoints(day.wake), 0);
  const weekFocusMinutes = days.reduce((sum, day) => sum + day.focus, 0);
  const weekPoints = weekWake + focusPoints(weekFocusMinutes);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.bg }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 18,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.border,
          }}
        >
          <View>
            <Text style={{ color: theme.colors.text, fontSize: 17, fontWeight: "800" }}>Leaderboard</Text>
            <Text style={{ color: theme.colors.muted, fontSize: 11, marginTop: 1 }}>
              Your last seven days, ranked.
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: theme.colors.muted, fontSize: 24, lineHeight: 26 }}>×</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 12 }}>
          <Card style={{ gap: 4 }}>
            <Label>This week</Label>
            <Text style={{ color: theme.colors.text, fontSize: 34, fontWeight: "900" }}>
              {weekPoints}
              <Text style={{ fontSize: 14, color: theme.colors.muted, fontWeight: "700" }}> points</Text>
            </Text>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11 }}>
              {weekWake} from wake-ups · {focusPoints(weekFocusMinutes)} from {weekFocusMinutes} focus
              minutes · {streak} day streak
            </Text>
          </Card>

          <View style={{ gap: 6 }}>
            <Label>Top days</Label>
            {board.map((day, index) => (
              <View
                key={day.key}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: index === 0 ? theme.colors.accentSoft : theme.colors.surface,
                  borderWidth: 1,
                  borderColor: index === 0 ? theme.colors.accent : theme.colors.border,
                }}
              >
                <Text style={{ width: 26, fontSize: 15, color: theme.colors.text, fontWeight: "800" }}>
                  {MEDALS[index] ?? index + 1}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "700" }}>
                    {day.label} {pad(day.date.getDate())}
                  </Text>
                  <Text style={{ color: theme.colors.muted, fontSize: 10, marginTop: 1 }}>
                    {day.wake
                      ? `Up at ${pad(new Date(day.wake.at).getHours())}:${pad(new Date(day.wake.at).getMinutes())}`
                      : "No wake-up"}{" "}
                    · {day.focus} focus min
                  </Text>
                </View>
                <Text style={{ color: theme.colors.accent, fontSize: 15, fontWeight: "900" }}>
                  {day.points}
                </Text>
              </View>
            ))}
          </View>

          <Card style={{ gap: 6 }}>
            <Label>How points work</Label>
            <Text style={{ color: theme.colors.textSoft, fontSize: 11.5, lineHeight: 18 }}>
              A wake-up gives 10 points. Getting up at 7:00 or earlier gives 5 more. Every 10
              minutes with the focus timer on gives 1 point.
            </Text>
          </Card>

          <Text style={{ color: theme.colors.muted, fontSize: 10, textAlign: "center", lineHeight: 15 }}>
            This board lives on this phone. A board with other people needs an internet server,
            and that is the next step.
          </Text>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
