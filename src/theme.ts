import { createContext, useContext } from "react";
import type { ThemeId, ThemeVariant } from "./types";

/**
 * The design system colours. Every screen reads one Theme object, so a theme
 * change reaches the whole app at once.
 */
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
  /** Bar and chrome colour. In a mixed theme this is the dark half. */
  chrome: string;
  chromeText: string;
  chromeMuted: string;
  isDark: boolean;
}

export interface Theme {
  id: ThemeId;
  variant: ThemeVariant;
  name: string;
  tagline: string;
  colors: ThemeColors;
}

export interface ThemeDef {
  id: ThemeId;
  name: string;
  tagline: string;
  pro: boolean;
  /** Accent pair on a light canvas. */
  light: { accent: string; accentAlt: string; accentText: string };
  /** Accent pair on a dark canvas. */
  dark: { accent: string; accentAlt: string; accentText: string };
  /** Tint used behind cards and the hero glow. */
  tint: string;
  /** Page colour for the light look. Tinted, never plain grey. */
  lightBg: string;
  /** Page colour for the dark look. Tinted, never plain black. */
  darkBg: string;
  /** Deep brand colour. Readable on light surfaces. */
  ink: string;
}

/**
 * Five themes with a real colour identity. Daylight is warm paper with a deep
 * indigo and coral pair; Nightfall is a navy night with aqua and lilac. The
 * three Pro themes each have their own canvas, not one grey base.
 */
export const THEME_DEFS: ThemeDef[] = [
  {
    id: "light",
    name: "Daylight",
    tagline: "Warm paper, indigo ink.",
    pro: false,
    light: { accent: "#2F47D6", accentAlt: "#E2603C", accentText: "#FFFFFF" },
    dark: { accent: "#F6F6F8", accentAlt: "#A6A6B2", accentText: "#0B0B0F" },
    tint: "#F0C3A2",
    lightBg: "#F7EEE2",
    darkBg: "#14131A",
    ink: "#232453",
  },
  {
    id: "dark",
    name: "Nightfall",
    tagline: "Navy night, aqua light.",
    pro: false,
    light: { accent: "#2F47D6", accentAlt: "#E2603C", accentText: "#FFFFFF" },
    dark: { accent: "#41E0C4", accentAlt: "#8C9BFF", accentText: "#04231F" },
    tint: "#2C4270",
    lightBg: "#ECF1F8",
    darkBg: "#060B18",
    ink: "#16213F",
  },
  {
    id: "ember",
    name: "Ember",
    tagline: "Copper light, warm dark.",
    pro: true,
    light: { accent: "#B84A17", accentAlt: "#D98A3D", accentText: "#FFFFFF" },
    dark: { accent: "#FF9E63", accentAlt: "#FFC98B", accentText: "#231007" },
    tint: "#F2A26B",
    lightBg: "#FFF0E4",
    darkBg: "#140B07",
    ink: "#3A1508",
  },
  {
    id: "aurora",
    name: "Aurora",
    tagline: "Violet night, teal light.",
    pro: true,
    light: { accent: "#5433E0", accentAlt: "#0E9C8F", accentText: "#FFFFFF" },
    dark: { accent: "#B9A5FF", accentAlt: "#8FE3D6", accentText: "#140A33" },
    tint: "#C9B6FF",
    lightBg: "#F1ECFF",
    darkBg: "#0A0718",
    ink: "#241452",
  },
  {
    id: "lagoon",
    name: "Lagoon",
    tagline: "Deep teal, clean air.",
    pro: true,
    light: { accent: "#0A6F67", accentAlt: "#0E7EA8", accentText: "#FFFFFF" },
    dark: { accent: "#5FE3CE", accentAlt: "#7FD3F7", accentText: "#04231F" },
    tint: "#9BE0D2",
    lightBg: "#E7F7F2",
    darkBg: "#04120F",
    ink: "#03332E",
  },
];

export const VARIANTS: { id: ThemeVariant; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "mixed", label: "Mixed" },
];

/** Blend two hex colours. `t` is the weight of the second colour. */
export function mix(a: string, b: string, t: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace("#", "");
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean;
    return [
      parseInt(full.slice(0, 2), 16),
      parseInt(full.slice(2, 4), 16),
      parseInt(full.slice(4, 6), 16),
    ];
  };
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  const to = (x: number, y: number) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r1, r2)}${to(g1, g2)}${to(b1, b2)}`;
}

function rgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function themeDef(id: ThemeId): ThemeDef {
  return THEME_DEFS.find((item) => item.id === id) ?? THEME_DEFS[1];
}

/**
 * Build one theme. A mixed theme keeps a light canvas for reading and adds a
 * dark bar and clock card, so it is a real combination of both looks.
 *
 * The light canvas carries a real tint from the theme. Text, borders and
 * shadows are stronger than a plain white page, so the light look keeps depth.
 */
export function buildTheme(id: ThemeId, variant: ThemeVariant): Theme {
  const def = themeDef(id);
  const mixed = variant === "mixed";
  const dark = variant === "dark";
  const accent = dark ? def.dark : def.light;

  const lightBg = def.lightBg;
  const lightSurface = mix(lightBg, "#FFFFFF", 0.78);
  const darkBg = def.darkBg;

  const bg = dark ? darkBg : lightBg;
  const bgAlt = dark ? mix(darkBg, "#FFFFFF", 0.05) : mix(lightBg, "#FFFFFF", 0.55);
  const surface = dark ? mix(darkBg, "#FFFFFF", 0.08) : lightSurface;
  const surfaceAlt = dark ? mix(darkBg, "#FFFFFF", 0.13) : mix(def.tint, "#FFFFFF", 0.68);

  const text = dark ? "#F6F6FA" : "#17141F";
  const textSoft = dark ? "#CDCDDB" : "#413C4C";
  const muted = dark ? "#9595A8" : "#6A6475";
  const border = dark ? "rgba(255,255,255,0.12)" : rgba(def.ink, 0.16);
  const ringTrack = dark ? "rgba(255,255,255,0.10)" : rgba(def.ink, 0.10);

  return {
    id: def.id,
    variant,
    name: def.name,
    tagline: def.tagline,
    colors: {
      bg,
      bgAlt,
      surface,
      surfaceAlt,
      text,
      textSoft,
      muted,
      accent: accent.accent,
      accentAlt: accent.accentAlt,
      accentText: accent.accentText,
      accentSoft: rgba(accent.accent, dark ? 0.20 : 0.14),
      border,
      danger: dark ? "#FF8189" : "#A62E22",
      success: dark ? "#6FE0B4" : "#14664B",
      ringTrack,
      gradient: dark
        ? [mix(surface, accent.accent, 0.14), darkBg]
        : [mix(def.tint, lightSurface, 0.42), lightBg],
      glow: rgba(accent.accentAlt, dark ? 0.28 : 0.26),
      overlay: rgba(dark ? "#05050A" : "#FFFDF8", 0.94),
      chrome: mixed ? def.darkBg : bg,
      chromeText: mixed ? "#F6F6FA" : text,
      chromeMuted: mixed ? "#9595A8" : muted,
      isDark: dark,
    },
  };
}

/** The five themes in their natural look, for pickers and previews. */
export const THEMES: Theme[] = THEME_DEFS.map((def) =>
  buildTheme(def.id, def.id === "light" ? "light" : "dark"),
);

/** Ink for the solid cards on the home screen. */
export function cardInk(theme: Theme): { bg: string; text: string; soft: string } {
  return { bg: theme.colors.surfaceAlt, text: theme.colors.text, soft: theme.colors.muted };
}

export const ThemeContext = createContext<Theme>(THEMES[1]);

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

export const DEFAULT_LIGHT_ON_DARK = "#FBF4EA";

/**
 * Cards that always sit on a light "paper" surface, like the mission panel on
 * the ringing screen. The games use this fixed light palette.
 */
export const GAME_THEME: Theme = {
  ...buildTheme("ember", "light"),
  name: "Mission",
  tagline: "Light mission surface.",
  colors: {
    ...buildTheme("ember", "light").colors,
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
    chrome: "#FDF7EE",
    chromeText: "#241B33",
    chromeMuted: "#7A6A86",
    isDark: false,
  },
};
