import { createContext, useContext } from "react";
import type { ThemeId } from "./types";

export interface ThemeColors {
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSoft: string;
  muted: string;
  accent: string;
  /** Second accent, used for gradients and highlights. */
  accentAlt: string;
  accentText: string;
  accentSoft: string;
  border: string;
  danger: string;
  success: string;
  ringTrack: string;
  gradient: [string, string];
  /** Soft colour for the glow behind the hero card. */
  glow: string;
  overlay: string;
  isDark: boolean;
}

export interface Theme {
  id: ThemeId;
  name: string;
  tagline: string;
  colors: ThemeColors;
}

/**
 * Three premium themes. All are deep, so the clock, the cards and the mission
 * screen stay readable at night. Each one has its own accent pair, so none of
 * them feels like a plain default clock.
 */
export const THEMES: Theme[] = [
  {
    id: "midnight",
    name: "Midnight",
    tagline: "Deep ink with mint light.",
    colors: {
      bg: "#060910",
      bgAlt: "#0B1020",
      surface: "#101A2C",
      surfaceAlt: "#16223A",
      text: "#EEF4FF",
      textSoft: "#BCC8DE",
      muted: "#7C8AA4",
      accent: "#5FE3C0",
      accentAlt: "#8FB6FF",
      accentText: "#032A22",
      accentSoft: "rgba(95,227,192,0.13)",
      border: "rgba(255,255,255,0.07)",
      danger: "#FF7B85",
      success: "#5FE3C0",
      ringTrack: "rgba(255,255,255,0.06)",
      gradient: ["#16273F", "#070B14"],
      glow: "rgba(95,227,192,0.20)",
      overlay: "rgba(4,7,14,0.90)",
      isDark: true,
    },
  },
  {
    id: "ember",
    name: "Ember",
    tagline: "Warm charcoal, copper and honey.",
    colors: {
      bg: "#0C0706",
      bgAlt: "#17100E",
      surface: "#1F1614",
      surfaceAlt: "#2A1E1A",
      text: "#FFF1E6",
      textSoft: "#DCC6B8",
      muted: "#A08778",
      accent: "#FF9A5A",
      accentAlt: "#F5C36B",
      accentText: "#2A1206",
      accentSoft: "rgba(255,154,90,0.14)",
      border: "rgba(255,240,230,0.08)",
      danger: "#FF6B6B",
      success: "#7ED9A7",
      ringTrack: "rgba(255,240,230,0.07)",
      gradient: ["#3A1E16", "#120A08"],
      glow: "rgba(255,154,90,0.22)",
      overlay: "rgba(10,5,4,0.90)",
      isDark: true,
    },
  },
  {
    id: "ivory",
    name: "Ivory",
    tagline: "Warm paper, bronze light. Light and premium.",
    colors: {
      bg: "#F7F2E9",
      bgAlt: "#FFFCF6",
      surface: "#FFFFFF",
      surfaceAlt: "#F2E9DA",
      text: "#211A2C",
      textSoft: "#4B4159",
      muted: "#877C90",
      accent: "#8A5A2B",
      accentAlt: "#C59A4E",
      accentText: "#FFFFFF",
      accentSoft: "rgba(138,90,43,0.12)",
      border: "rgba(33,26,44,0.10)",
      danger: "#B23A2F",
      success: "#2E7D5B",
      ringTrack: "rgba(33,26,44,0.10)",
      gradient: ["#FFFBF3", "#EFE3D1"],
      glow: "rgba(197,154,78,0.30)",
      overlay: "rgba(255,252,246,0.86)",
      isDark: false,
    },
  },
  {
    id: "aurora",
    name: "Aurora",
    tagline: "Night violet with teal and rose light.",
    colors: {
      bg: "#09060F",
      bgAlt: "#120C24",
      surface: "#1A1233",
      surfaceAlt: "#241A44",
      text: "#F6EEFF",
      textSoft: "#CFC0E8",
      muted: "#937FB0",
      accent: "#C9A5FF",
      accentAlt: "#6FE8D2",
      accentText: "#1B0A33",
      accentSoft: "rgba(201,165,255,0.16)",
      border: "rgba(246,238,255,0.09)",
      danger: "#FF7AA8",
      success: "#6FE8D2",
      ringTrack: "rgba(246,238,255,0.08)",
      gradient: ["#331B5C", "#0A0714"],
      glow: "rgba(201,165,255,0.24)",
      overlay: "rgba(6,4,12,0.90)",
      isDark: true,
    },
  },
];

/**
 * Cards that always sit on a light "paper" surface, like the mission panel on
 * the ringing screen. The theme text colour is wrong there, so the games use
 * this fixed light palette instead of the theme one.
 */
export const GAME_THEME: Theme = {
  id: "ember",
  name: "Mission",
  tagline: "Light mission surface.",
  colors: {
    bg: "#FDF7EE",
    bgAlt: "#F7EEDF",
    surface: "#FDF7EE",
    surfaceAlt: "#F1E5D2",
    text: "#241B33",
    textSoft: "#4A3C5C",
    muted: "#7A6A86",
    accent: "#E2803A",
    accentAlt: "#C9923C",
    accentText: "#FFFFFF",
    accentSoft: "rgba(226,128,58,0.16)",
    border: "rgba(36,27,51,0.12)",
    danger: "#C7425F",
    success: "#248C6D",
    ringTrack: "rgba(36,27,51,0.10)",
    gradient: ["#FDF7EE", "#F7EEDF"],
    glow: "rgba(226,128,58,0.16)",
    overlay: "rgba(36,27,51,0.82)",
    isDark: false,
  },
};

/** Ink for the solid cards on the home screen. */
export function cardInk(theme: Theme): { bg: string; text: string; soft: string } {
  return { bg: theme.colors.surfaceAlt, text: theme.colors.text, soft: theme.colors.muted };
}

export const ThemeContext = createContext<Theme>(THEMES[0]);

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export const DEFAULT_LIGHT_ON_DARK = "#FBF4EA";
