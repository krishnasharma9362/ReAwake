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
  /** Tint used behind the light hero card. */
  tint: string;
}

/** Free themes. Both are monochrome, like the logo. */
export const THEME_DEFS: ThemeDef[] = [
  {
    id: "light",
    name: "Daylight",
    tagline: "Ink on paper.",
    pro: false,
    light: { accent: "#14131A", accentAlt: "#4A4954", accentText: "#FFFFFF" },
    dark: { accent: "#F6F6F8", accentAlt: "#A6A6B2", accentText: "#0B0B0F" },
    tint: "#FFFFFF",
  },
  {
    id: "dark",
    name: "Nightfall",
    tagline: "Soft black, low glare.",
    pro: false,
    light: { accent: "#14131A", accentAlt: "#4A4954", accentText: "#FFFFFF" },
    dark: { accent: "#F6F6F8", accentAlt: "#8B8B97", accentText: "#0B0B0F" },
    tint: "#1B1B22",
  },
  {
    id: "ember",
    name: "Ember",
    tagline: "Copper light, warm dark.",
    pro: true,
    light: { accent: "#B4511F", accentAlt: "#D98A3D", accentText: "#FFFFFF" },
    dark: { accent: "#FF9E63", accentAlt: "#FFC98B", accentText: "#231007" },
    tint: "#FFE6D5",
  },
  {
    id: "aurora",
    name: "Aurora",
    tagline: "Violet night, teal light.",
    pro: true,
    light: { accent: "#5B3DF5", accentAlt: "#8F6BFF", accentText: "#FFFFFF" },
    dark: { accent: "#B9A5FF", accentAlt: "#8FE3D6", accentText: "#140A33" },
    tint: "#EDE7FF",
  },
  {
    id: "lagoon",
    name: "Lagoon",
    tagline: "Deep teal, clean air.",
    pro: true,
    light: { accent: "#0E7C74", accentAlt: "#159E8F", accentText: "#FFFFFF" },
    dark: { accent: "#5FE3CE", accentAlt: "#7FD3F7", accentText: "#04231F" },
    tint: "#DDF6F1",
  },
];

export const VARIANTS: { id: ThemeVariant; label: string }[] = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
  { id: "mixed", label: "Mixed" },
];

type Canvas = {
  bg: string;
  bgAlt: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textSoft: string;
  muted: string;
  border: string;
  ringTrack: string;
};

const LIGHT: Canvas = {
  bg: "#F5F4F0",
  bgAlt: "#FDFCF9",
  surface: "#FFFFFF",
  surfaceAlt: "#EDECE5",
  text: "#131218",
  textSoft: "#494852",
  muted: "#7F7E89",
  border: "rgba(19,18,24,0.10)",
  ringTrack: "rgba(19,18,24,0.08)",
};

const DARK: Canvas = {
  bg: "#08080B",
  bgAlt: "#111116",
  surface: "#15151B",
  surfaceAlt: "#1E1E26",
  text: "#F5F5F7",
  textSoft: "#C2C2CC",
  muted: "#84848F",
  border: "rgba(255,255,255,0.09)",
  ringTrack: "rgba(255,255,255,0.08)",
};

/** Blend two hex colours. `t` is the weight of the second colour. */
function mix(a: string, b: string, t: number): string {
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
 */
export function buildTheme(id: ThemeId, variant: ThemeVariant): Theme {
  const def = themeDef(id);
  const mixed = variant === "mixed";
  const dark = variant === "dark";
  const canvas = dark ? DARK : LIGHT;
  const accent = dark ? def.dark : def.light;
  const tint = mix(def.tint, "#FFFFFF", 0.55);
  const heroTop = dark ? mix(canvas.surface, accent.accent, 0.16) : mix("#FFFFFF", def.tint, 0.4);

  return {
    id: def.id,
    variant,
    name: def.name,
    tagline: def.tagline,
    colors: {
      bg: canvas.bg,
      bgAlt: canvas.bgAlt,
      surface: canvas.surface,
      surfaceAlt: canvas.surfaceAlt,
      text: canvas.text,
      textSoft: canvas.textSoft,
      muted: canvas.muted,
      accent: accent.accent,
      accentAlt: accent.accentAlt,
      accentText: accent.accentText,
      accentSoft: rgba(accent.accent, dark ? 0.16 : 0.10),
      border: canvas.border,
      danger: dark ? "#FF8189" : "#B23A2F",
      success: dark ? "#6FE0B4" : "#1D7A5B",
      ringTrack: canvas.ringTrack,
      gradient: dark ? [heroTop, canvas.bg] : [tint, canvas.bgAlt],
      glow: rgba(accent.accent, dark ? 0.26 : 0.18),
      overlay: rgba(dark ? "#05050A" : "#FFFDF8", 0.92),
      chrome: mixed ? DARK.bg : canvas.bg,
      chromeText: mixed ? DARK.text : canvas.text,
      chromeMuted: mixed ? DARK.muted : canvas.muted,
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
