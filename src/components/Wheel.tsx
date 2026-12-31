import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useTheme } from "../theme";
import { pad } from "../lib/time";

const ITEM = 44;

/** True when the phone shows times as 1–12 with AM and PM. */
function uses12Hour(): boolean {
  try {
    const sample = new Date(2020, 0, 1, 13, 0).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    return /am|pm/i.test(sample);
  } catch {
    return false;
  }
}

/**
 * One looping drum. The list is repeated, so a flick in either direction keeps
 * the values in order and wraps (00 ↔ 59, 12 ↔ 01). A flick keeps its speed
 * and snaps to a row. When the value changes from outside (typing or an arrow),
 * the drum takes the shortest way round to the new row.
 */
export function WheelColumn({
  values,
  value,
  onChange,
  width = 58,
  label,
  big,
  format,
}: {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  width?: number;
  label?: string;
  big?: boolean;
  /** Label for one row. Defaults to a two-digit number. */
  format?: (value: number) => string;
}) {
  const theme = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = Math.max(1, values.length);
  // Enough rows on both sides for a fast flick, without a huge list.
  const repeat = count <= 1 ? 1 : count >= 30 ? 5 : 9;
  const total = count * repeat;
  const centerCycle = Math.floor(repeat / 2);
  const index = Math.max(0, values.indexOf(value));
  const latest = useRef({ values, value, onChange });
  latest.current = { values, value, onChange };
  /** The absolute row at the selection band. */
  const centerAbs = useRef(centerCycle * count + index);
  const didInit = useRef(false);

  const scrollToAbs = (abs: number, animated: boolean) => {
    ref.current?.scrollTo({ y: abs * ITEM, animated });
  };

  /** Rows between `from` and the wanted value, the short way round. */
  const nearestAbs = (vIndex: number, from: number) => {
    if (count <= 1) return 0;
    const current = ((from % count) + count) % count;
    let delta = (vIndex - current + count) % count;
    if (delta > count / 2) delta -= count;
    let target = from + delta;
    // Keep one full cycle of rows above and below, so a flick never hits a wall.
    const min = count;
    const max = total - count - 1;
    if (target < min) target += count * Math.ceil((min - target) / count);
    if (target > max) target -= count * Math.ceil((target - max) / count);
    return Math.max(0, Math.min(total - 1, target));
  };

  // A new list (for example 12 rows to 24 rows) starts at the middle cycle.
  useEffect(() => {
    didInit.current = false;
    centerAbs.current = centerCycle * count + index;
    const timer = setTimeout(() => {
      if (!didInit.current) {
        didInit.current = true;
        scrollToAbs(centerAbs.current, false);
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  // A value change from outside (typing, arrows) moves the short way round.
  useEffect(() => {
    if (count <= 1) return;
    const currentIdx = ((centerAbs.current % count) + count) % count;
    if (currentIdx === index) return;
    const target = nearestAbs(index, centerAbs.current);
    centerAbs.current = target;
    const timer = setTimeout(() => scrollToAbs(target, true), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, count]);

  const commit = (offsetY: number) => {
    const { values: list, value: current, onChange: change } = latest.current;
    const n = list.length;
    if (n <= 1) return;
    const abs = Math.max(0, Math.min(total - 1, Math.round(offsetY / ITEM)));
    centerAbs.current = abs;
    const chosen = list[abs % n];
    if (chosen === undefined) return;
    if (chosen !== current) {
      change(chosen);
      Haptics.selectionAsync().catch(() => undefined);
    }
  };

  const step = (delta: number) => {
    if (count <= 1) return;
    const currentIdx = ((centerAbs.current % count) + count) % count;
    const nextIdx = ((currentIdx + delta) % count + count) % count;
    const chosen = values[nextIdx];
    if (chosen === undefined || chosen === value) return;
    onChange(chosen);
    Haptics.selectionAsync().catch(() => undefined);
  };

  return (
    <View style={{ alignItems: "center" }}>
      <Pressable
        onPress={() => step(-1)}
        hitSlop={8}
        accessibilityLabel={`${label ?? "Value"} up`}
        style={{ height: 16, justifyContent: "center" }}
      >
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>▲</Text>
      </Pressable>
      <View style={{ height: ITEM * 3, width, borderRadius: 14, overflow: "hidden" }}>
        <SelectionBand />
        <ScrollView
          ref={ref}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingVertical: ITEM }}
          snapToInterval={ITEM}
          snapToAlignment="start"
          decelerationRate="normal"
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          // Follow the row nearest the selection band while the wheel moves,
          // so the value on screen and the saved value can never differ.
          onScroll={(event) => {
            if (!didInit.current) return;
            const offsetY = event.nativeEvent.contentOffset.y;
            const abs = Math.max(0, Math.min(total - 1, Math.round(offsetY / ITEM)));
            if (abs !== centerAbs.current) commit(offsetY);
          }}
          onContentSizeChange={() => {
            if (didInit.current) return;
            didInit.current = true;
            scrollToAbs(centerAbs.current, false);
          }}
          onScrollBeginDrag={() => undefined}
          onScrollEndDrag={(event) => commit(event.nativeEvent.contentOffset.y)}
          onMomentumScrollEnd={(event) => commit(event.nativeEvent.contentOffset.y)}
          accessibilityLabel={label}
        >
          {Array.from({ length: total }, (_, abs) => {
            const item = values[abs % count];
            const selected = abs % count === index;
            return (
              <View key={abs} style={{ height: ITEM, alignItems: "center", justifyContent: "center" }}>
                <Text
                  style={{
                    color: selected ? theme.colors.text : theme.colors.muted,
                    fontSize: selected ? (big ? 30 : 26) : big ? 20 : 18,
                    fontWeight: selected ? "800" : "600",
                    fontVariant: ["tabular-nums"],
                    opacity: selected ? 1 : 0.7,
                  }}
                >
                  {format ? format(item) : pad(item)}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      </View>
      <Pressable
        onPress={() => step(1)}
        hitSlop={8}
        accessibilityLabel={`${label ?? "Value"} down`}
        style={{ height: 16, justifyContent: "center" }}
      >
        <Text style={{ color: theme.colors.muted, fontSize: 10 }}>▼</Text>
      </Pressable>
      {label ? (
        <Text style={{ color: theme.colors.muted, fontSize: 9, letterSpacing: 1.6, marginTop: 1 }}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

/** Thin lines that mark the selected row, so the wheel reads like a real drum. */
function SelectionBand() {
  const theme = useTheme();
  return (
    <>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: ITEM,
          height: ITEM,
          left: 0,
          right: 0,
          borderRadius: 12,
          backgroundColor: theme.colors.accentSoft,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: ITEM,
          left: 6,
          right: 6,
          height: 1,
          backgroundColor: theme.colors.border,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: ITEM * 2 - 1,
          left: 6,
          right: 6,
          height: 1,
          backgroundColor: theme.colors.border,
        }}
      />
    </>
  );
}

/**
 * Clock wheels with a large time on top. Swipe the wheels, use the arrows, or
 * type the time. The hour wheel follows the phone's 12-hour or 24-hour format,
 * and an AM/PM switch appears when the phone uses 12 hours.
 */
export function TimeWheel({
  hour,
  minute,
  onChange,
  compact,
}: {
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
  compact?: boolean;
}) {
  const theme = useTheme();
  const twelve = useMemo(() => uses12Hour(), []);
  const [typing, setTyping] = useState(false);
  const [hourText, setHourText] = useState(pad(hour));
  const [minuteText, setMinuteText] = useState(pad(minute));
  const pm = hour >= 12;

  useEffect(() => {
    setHourText(pad(hour));
    setMinuteText(pad(minute));
  }, [hour, minute]);

  const commitHour = (text: string) => {
    const clean = text.replace(/[^0-9]/g, "").slice(0, 2);
    setHourText(clean);
    const number = Number(clean);
    if (clean.length === 0) return;
    if (twelve) {
      if (number >= 1 && number <= 12) onChange((number % 12) + (pm ? 12 : 0), minute);
      return;
    }
    if (number >= 0 && number <= 23) onChange(number, minute);
  };

  const commitMinute = (text: string) => {
    const clean = text.replace(/[^0-9]/g, "").slice(0, 2);
    setMinuteText(clean);
    const number = Number(clean);
    if (clean.length > 0 && number >= 0 && number <= 59) onChange(hour, number);
  };

  const hours = twelve
    ? Array.from({ length: 12 }, (_, index) => (index === 0 ? 12 : index))
    : Array.from({ length: 24 }, (_, index) => index);
  const minutes = Array.from({ length: 60 }, (_, index) => index);
  const shownHour = twelve ? hour % 12 || 12 : hour;

  const pickHour = (next: number) => {
    if (!twelve) {
      onChange(next, minute);
      return;
    }
    onChange((next % 12) + (pm ? 12 : 0), minute);
  };

  const setMeridiem = (next: "AM" | "PM") => {
    const base = hour % 12;
    onChange(next === "PM" ? base + 12 : base, minute);
  };

  return (
    <View style={{ gap: 6, alignItems: "center" }}>
      <Pressable onPress={() => setTyping((current) => !current)} hitSlop={10} style={{ alignItems: "center" }}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: compact ? 42 : 52,
            fontWeight: "800",
            letterSpacing: -1.5,
            fontVariant: ["tabular-nums"],
          }}
        >
          {pad(shownHour)}:{pad(minute)}
          {twelve ? (
            <Text style={{ fontSize: (compact ? 42 : 52) * 0.36, fontWeight: "800" }}>
              {" "}
              {pm ? "PM" : "AM"}
            </Text>
          ) : null}
        </Text>
        <Text style={{ color: theme.colors.muted, fontSize: 10, letterSpacing: 1.6, fontWeight: "700" }}>
          {typing ? "TAP TO USE THE WHEEL" : "TAP THE TIME TO TYPE IT"}
        </Text>
      </Pressable>

      {typing ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}>
          <TextInput
            value={hourText}
            onChangeText={commitHour}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            autoFocus
            accessibilityLabel="Hour"
            style={inputStyle(theme, 34)}
          />
          <Text style={{ color: theme.colors.muted, fontSize: 24, fontWeight: "800" }}>:</Text>
          <TextInput
            value={minuteText}
            onChangeText={commitMinute}
            keyboardType="number-pad"
            maxLength={2}
            selectTextOnFocus
            accessibilityLabel="Minute"
            style={inputStyle(theme, 34)}
          />
          {twelve ? (
            <View style={{ gap: 4 }}>
              {(["AM", "PM"] as const).map((item) => {
                const active = item === (pm ? "PM" : "AM");
                return (
                  <Pressable
                    key={item}
                    onPress={() => setMeridiem(item)}
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: active ? theme.colors.accent : theme.colors.surfaceAlt,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? theme.colors.accentText : theme.colors.textSoft,
                        fontSize: 11,
                        fontWeight: "800",
                      }}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          <Pressable
            onPress={() => setTyping(false)}
            style={{
              marginLeft: 4,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: theme.colors.accent,
            }}
          >
            <Text style={{ color: theme.colors.accentText, fontWeight: "800", fontSize: 12 }}>Set</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 0 }}>
          <WheelColumn
            values={hours}
            value={shownHour}
            onChange={pickHour}
            width={compact ? 52 : 58}
            label="HOUR"
            big
          />
          <Text style={{ color: theme.colors.muted, fontSize: 22, fontWeight: "800", marginBottom: 14 }}>:</Text>
          <WheelColumn
            values={minutes}
            value={minute}
            onChange={(next) => onChange(hour, next)}
            width={compact ? 52 : 58}
            label="MIN"
            big
          />
          {twelve ? (
            <View style={{ marginBottom: 14, marginLeft: 4, gap: 4 }}>
              {(["AM", "PM"] as const).map((item) => {
                const active = item === (pm ? "PM" : "AM");
                return (
                  <Pressable
                    key={item}
                    onPress={() => setMeridiem(item)}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 6,
                      borderRadius: 8,
                      backgroundColor: active ? theme.colors.accent : theme.colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: active ? theme.colors.accent : theme.colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? theme.colors.accentText : theme.colors.textSoft,
                        fontSize: 10,
                        fontWeight: "800",
                      }}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      )}

      <Pressable onPress={() => setTyping(true)} hitSlop={8}>
        <Text style={{ color: theme.colors.accent, fontSize: 10.5, fontWeight: "800" }}>
          Type the hour and minute
        </Text>
      </Pressable>
    </View>
  );
}

function inputStyle(theme: ReturnType<typeof useTheme>, size: number) {
  return {
    color: theme.colors.text,
    backgroundColor: theme.colors.surfaceAlt,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
    fontSize: size,
    fontWeight: "800" as const,
    textAlign: "center" as const,
    width: 78,
    flexGrow: 0,
  };
}
