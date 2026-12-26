import type { TimerThemeId } from "../types";

export interface TimerTheme {
  id: TimerThemeId;
  name: string;
  /** Three stops for the background gradient. */
  gradient: [string, string, string];
  text: string;
  soft: string;
  accent: string;
  /** Colour of the empty part of the tick ring. */
  track: string;
  /** Clock shape: bold digits, or thin and wide. */
  clock: "bold" | "thin";
  /** Text colour for the main button, which sits on the accent colour. */
  buttonText: string;
  /** Dark or light system status bar. */
  lightBar: boolean;
  pro: boolean;
}

/** Full-screen looks for a running timer. */
export const TIMER_THEMES: TimerTheme[] = [
  {
    id: "ink",
    name: "Ink",
    gradient: ["#111C2F", "#0A1120", "#05080F"],
    text: "#F2F6FF",
    soft: "#A9B7D0",
    accent: "#5FE3C0",
    track: "rgba(242,246,255,0.14)",
    clock: "bold",
    buttonText: "#0A0A0A",
    lightBar: true,
    pro: false,
  },
  {
    id: "aurora",
    name: "Aurora",
    gradient: ["#3A1E63", "#1B1036", "#08040F"],
    text: "#F8F0FF",
    soft: "#CBB6E8",
    accent: "#C9A5FF",
    track: "rgba(248,240,255,0.16)",
    clock: "thin",
    buttonText: "#1B0A33",
    lightBar: true,
    pro: true,
  },
  {
    id: "sunset",
    name: "Sunset",
    gradient: ["#4A1B1B", "#27100F", "#0B0504"],
    text: "#FFF0E4",
    soft: "#DCBBA8",
    accent: "#FF9A5A",
    track: "rgba(255,240,228,0.16)",
    clock: "bold",
    buttonText: "#2A1206",
    lightBar: true,
    pro: true,
  },
  {
    id: "mint",
    name: "Mint",
    gradient: ["#0E3B34", "#0A241F", "#04100E"],
    text: "#EDFFF9",
    soft: "#A8D8CB",
    accent: "#7CFFD4",
    track: "rgba(237,255,249,0.16)",
    clock: "thin",
    buttonText: "#04100E",
    lightBar: true,
    pro: true,
  },
  {
    id: "mono",
    name: "Mono",
    gradient: ["#2B2B2E", "#1A1A1C", "#0A0A0B"],
    text: "#FAFAFA",
    soft: "#B4B4B8",
    accent: "#E8D9B5",
    track: "rgba(250,250,250,0.14)",
    clock: "thin",
    buttonText: "#0A0A0B",
    lightBar: true,
    pro: true,
  },
  {
    id: "linen",
    name: "Linen",
    gradient: ["#FFF8EC", "#F4E7D4", "#E7D6BD"],
    text: "#241B33",
    soft: "#6E5F78",
    accent: "#A9692F",
    track: "rgba(36,27,51,0.16)",
    clock: "thin",
    buttonText: "#FFF9F0",
    lightBar: false,
    pro: true,
  },
];

export function timerTheme(id: TimerThemeId): TimerTheme {
  return TIMER_THEMES.find((theme) => theme.id === id) ?? TIMER_THEMES[0];
}
