import type { Lang } from "./i18n";

// Colour palette for a ticket. The primary is a hex colour, the secondary is
// worked out from it with one of the colour harmony rules Adobe Color uses,
// and the tertiary is always a light and a dark neutral for backgrounds and
// text, tinted very slightly towards the primary.

export type Harmony = "analogous" | "mono" | "triad" | "complementary" | "split" | "square";
export const HARMONIES: Harmony[] = ["analogous", "mono", "triad", "complementary", "split", "square"];
export const HARMONY_CODE: Record<Harmony, string> = {
  analogous: "a",
  mono: "m",
  triad: "t",
  complementary: "c",
  split: "s",
  square: "q",
};

// Hue offset of the secondary from the primary, in degrees.
const HUE_SHIFT: Record<Harmony, number> = {
  analogous: 30,
  mono: 0,
  triad: 120,
  complementary: 180,
  split: 150,
  square: 90,
};

export type Primary = { hex: string; en: string; id: string };

export const PRIMARIES: Primary[] = [
  { hex: "#1d6fe8", en: "Blue", id: "Biru" },
  { hex: "#c62828", en: "Red", id: "Merah" },
  { hex: "#e8590c", en: "Orange", id: "Oranye" },
  { hex: "#f2b705", en: "Yellow", id: "Kuning" },
  { hex: "#2e7d32", en: "Green", id: "Hijau" },
  { hex: "#00897b", en: "Teal", id: "Toska" },
  { hex: "#6a3de8", en: "Purple", id: "Ungu" },
  { hex: "#d6336c", en: "Pink", id: "Merah muda" },
  { hex: "#8d5524", en: "Brown", id: "Cokelat" },
];

// "free": no colour given, the designer picks. "random": any preset.
export type ColorChoice = "free" | "random" | string;
export type HarmonyChoice = Harmony | "random";

export const isHex = (v: unknown): v is string =>
  typeof v === "string" && /^#[0-9a-f]{6}$/.test(v);

type Hsl = { h: number; s: number; l: number };

function toHsl(hex: string): Hsl {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h =
    max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

function toHex({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0"))
      .join("")
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function secondaryOf(primary: string, harmony: Harmony): string {
  const p = toHsl(primary);
  if (harmony === "mono") {
    // Same hue, clearly lighter or darker so the two can be told apart.
    return toHex({ h: p.h, s: p.s, l: p.l < 0.5 ? clamp(p.l + 0.3, 0, 0.82) : p.l - 0.28 });
  }
  // Keep the primary's strength, but avoid very dark secondaries: a dark
  // orange or yellow turns muddy brown. Very strong primaries get a softer
  // secondary so the pair does not glare.
  return toHex({ h: (p.h + HUE_SHIFT[harmony]) % 360, s: Math.min(p.s, 0.78), l: clamp(p.l, 0.42, 0.6) });
}

// Light and dark neutral for backgrounds and text.
export function neutralsOf(primary: string): { light: string; dark: string } {
  const { h } = toHsl(primary);
  return { light: toHex({ h, s: 0.25, l: 0.97 }), dark: toHex({ h, s: 0.25, l: 0.12 }) };
}

// A plain colour name for any hex, so custom colours can be described too.
export function colorName(hex: string, lang: Lang): string {
  const preset = PRIMARIES.find((c) => c.hex === hex);
  if (preset) return preset[lang];
  const { h, s, l } = toHsl(hex);
  const id = lang === "id";
  if (s < 0.12) return l > 0.6 ? (id ? "Abu-abu muda" : "Light grey") : l < 0.25 ? (id ? "Hitam" : "Black") : id ? "Abu-abu" : "Grey";
  const hues: [number, string, string][] = [
    [15, "Red", "Merah"],
    [40, "Orange", "Oranye"],
    [65, "Yellow", "Kuning"],
    [160, "Green", "Hijau"],
    [195, "Teal", "Toska"],
    [250, "Blue", "Biru"],
    [290, "Purple", "Ungu"],
    [345, "Pink", "Merah muda"],
    [361, "Red", "Merah"],
  ];
  const [, en, idName] = hues.find(([end]) => h < end)!;
  const base = id ? idName : en;
  if (l > 0.7) return id ? `${base} muda` : `Light ${base.toLowerCase()}`;
  if (l < 0.28) return id ? `${base} tua` : `Dark ${base.toLowerCase()}`;
  return base;
}

export type Palette = {
  primary: string;
  secondary: string;
  light: string;
  dark: string;
  harmony: Harmony;
};

export function paletteOf(primary: string, harmony: Harmony): Palette {
  return { primary, secondary: secondaryOf(primary, harmony), harmony, ...neutralsOf(primary) };
}
