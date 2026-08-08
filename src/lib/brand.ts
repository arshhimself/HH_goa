/** Brand constants pulled from hhgoa.com — event is Hacker House Goa 2026,
 *  Oct 28–31, by 2:47PM Studio. "247" is load-bearing in their identity. */
export const EVENT = {
  name: "HACKER HOUSE GOA",
  year: "2026",
  short: "HH GOA",
  dates: "OCT 28–31, 2026",
  place: "GOA, INDIA",
  tagline: "LESS NOISE. MORE SIGNAL.",
  motto: "BUILD · SHIP · REPEAT",
  host: "2:47PM STUDIO",
  hashtag: "FrameInGoa",
  site: "hhgoa.com",
} as const;

export type ThemeId = "goa" | "palm" | "sunrise" | "ember" | "mono";

export type Theme = {
  id: ThemeId;
  name: string;
  /** card background */
  bg: string;
  /** primary type on bg */
  fg: string;
  /** de-emphasised type */
  mute: string;
  accent: string;
  accent2: string;
  /** hairline rules on the card */
  rule: string;
  /** true when accent is bright enough that ink text sits on it */
  onAccent: string;
};

/** Every theme sits on a dark ground. A light card stock looks good in
 *  isolation but loses pale elements — cream rules, white lanyard, blown-out
 *  photo edges — the moment a real photo lands on it. Dark ground, light type. */
export const THEMES: Record<ThemeId, Theme> = {
  /** House palette off the HH Goa cards: palm green, hot pink, sun yellow. */
  goa: {
    id: "goa",
    name: "Goa",
    bg: "#0e4429",
    fg: "#f7f0da",
    mute: "#8fb197",
    accent: "#ff0080",
    accent2: "#fee101",
    rule: "rgba(247,240,218,0.24)",
    onAccent: "#f7f0da",
  },
  /** Deeper night green — same palette, more contrast behind bright photos. */
  palm: {
    id: "palm",
    name: "Palm",
    bg: "#06251a",
    fg: "#f4ecd6",
    mute: "#7ba088",
    accent: "#fee101",
    accent2: "#ff0080",
    rule: "rgba(244,236,214,0.22)",
    onAccent: "#06251a",
  },
  sunrise: {
    id: "sunrise",
    name: "Sunrise",
    bg: "#1a1109",
    fg: "#f6ecdd",
    mute: "#a1917c",
    accent: "#ff5a1f",
    accent2: "#ffb020",
    rule: "rgba(246,236,221,0.2)",
    onAccent: "#1a1109",
  },
  ember: {
    id: "ember",
    name: "Ember",
    bg: "#190f10",
    fg: "#f5eee5",
    mute: "#a2877f",
    accent: "#ff3d2e",
    accent2: "#ffc24a",
    rule: "rgba(245,238,229,0.2)",
    onAccent: "#190f10",
  },
  mono: {
    id: "mono",
    name: "Mono",
    bg: "#141410",
    fg: "#ededdf",
    mute: "#8a897e",
    accent: "#ededdf",
    accent2: "#ff5a1f",
    rule: "rgba(237,237,223,0.2)",
    onAccent: "#141410",
  },
};

export const THEME_LIST = [
  THEMES.goa,
  THEMES.palm,
  THEMES.sunrise,
  THEMES.ember,
  THEMES.mono,
];

export type FrameStyle = "goa" | "credential" | "poster" | "signal";
export type PhotoTone = "natural" | "warm" | "mono" | "punch";
export type DetailDensity = "clean" | "standard" | "max";

export type RenderOptions = {
  frameStyle: FrameStyle;
  photoTone: PhotoTone;
  detailDensity: DetailDensity;
};

export const DEFAULT_RENDER_OPTIONS: RenderOptions = {
  frameStyle: "goa",
  photoTone: "natural",
  detailDensity: "standard",
};

export const FRAME_STYLES: { id: FrameStyle; label: string }[] = [
  { id: "goa", label: "Goa" },
  { id: "credential", label: "Credential" },
  { id: "poster", label: "Poster" },
  { id: "signal", label: "Signal" },
];

export const PHOTO_TONES: { id: PhotoTone; label: string }[] = [
  { id: "natural", label: "Natural" },
  { id: "warm", label: "Warm" },
  { id: "mono", label: "Mono" },
  { id: "punch", label: "Punch" },
];

export const DETAIL_DENSITIES: { id: DetailDensity; label: string }[] = [
  { id: "clean", label: "Clean" },
  { id: "standard", label: "Standard" },
  { id: "max", label: "Max" },
];

export const FONT_DISPLAY = "HHArchivo";
export const FONT_COND = "HHArchivoCond";
export const FONT_MONO = "HHMono";

export const EXPORT_SIZES = {
  pfp: { w: 1500, h: 1500 },
  pass: { w: 1600, h: 900 },
  story: { w: 1080, h: 1920 },
} as const;
