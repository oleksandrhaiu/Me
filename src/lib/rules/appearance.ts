/**
 * Оформление аккаунта: вид, тема и свой цвет акцента. Хранится в settings и идёт за человеком
 * на все устройства. Как это рисуется — components/appearance.tsx и globals.css.
 */

import type { Ambient } from "./ambient";

export const LOOKS = ["live", "minimal"] as const;
export type Look = (typeof LOOKS)[number];
export const DEFAULT_LOOK: Look = "live";

interface ThemeSpec {
  key: string;
  accent: string;
  background: string;
  /** Полоса меню, панель, поверхность, приподнятое. Нет — считаются из фона и tint. */
  shades?: readonly [rail: string, pane: string, surface: string, raised: string];
  /** Чем осветляются поверхности, по умолчанию акцентом. */
  tint?: string;
  /** Три сферы фона. */
  orbs?: readonly [string, string, string];
  /** Скругление карточек и кнопок в точках. */
  radius?: readonly [card: number, control: number];
  /** Неподвижная фактура фона: CSS background, рисуется один раз. */
  texture?: string;
  /** Живой фон (rules/ambient.ts). */
  ambient?: Ambient;
  /** По мотивам какой игры. Чужих картинок и шрифтов нет, только цвета и форма. */
  game?: string;
}

/** Тёмные углы, как от одной лампы посреди комнаты. */
const vignette = (part: number) =>
  `radial-gradient(ellipse at 50% 35%, transparent 45%, rgb(0 0 0 / ${part}))`;
/** Сетка: клетка size, линии цвета color. */
const grid = (size: number, color: string) =>
  `linear-gradient(${color} 1px, transparent 1px) 0 0 / ${size}px ${size}px, linear-gradient(90deg, ${color} 1px, transparent 1px) 0 0 / ${size}px ${size}px`;

/**
 * Все темы. Новая — одна запись здесь и название в settings/theme-names.ts: стили, превью и
 * живой фон соберутся сами.
 */
export const THEMES = [
  { key: "kunzite", accent: "#9d6bff", background: "#14111a" },
  {
    key: "ocean",
    accent: "#5b9dff",
    background: "#0f1419",
    shades: ["#0b0f14", "#121821", "#18202b", "#212b38"],
  },
  {
    key: "mint",
    accent: "#3ecfb2",
    background: "#0f1513",
    shades: ["#0b100e", "#121a17", "#18221e", "#212d28"],
  },
  {
    key: "coral",
    accent: "#ff7a59",
    background: "#17110f",
    shades: ["#110c0b", "#1c1513", "#241b18", "#2f2420"],
  },
  {
    key: "rose",
    accent: "#f472b6",
    background: "#171015",
    shades: ["#110b0f", "#1c141a", "#241a21", "#2f222b"],
  },
  {
    key: "graphite",
    accent: "#e4e4e7",
    background: "#121212",
    shades: ["#0d0d0d", "#161616", "#1c1c1c", "#262626"],
  },
  {
    key: "basement",
    game: "The Binding of Isaac",
    accent: "#e5695c",
    background: "#17110d",
    tint: "#c79a6b",
    orbs: ["#f08a3c", "#e02b2b", "#b5763a"],
    radius: [14, 9],
    texture: vignette(0.4),
    ambient: "tears",
  },
  {
    key: "neon",
    game: "Cyberpunk 2077",
    accent: "#f7e733",
    background: "#0b0b10",
    tint: "#3fd9ea",
    orbs: ["#ff2a6d", "#05d9e8", "#7a2bd6"],
    radius: [4, 3],
    texture: `repeating-linear-gradient(rgb(255 255 255 / 0.022) 0 1px, transparent 1px 3px), ${grid(56, "rgb(5 217 232 / 0.05)")}`,
    ambient: "rain",
  },
  {
    key: "nest",
    game: "Hollow Knight",
    accent: "#b9d4ee",
    background: "#0b1017",
    tint: "#6f95bd",
    orbs: ["#2f5f8f", "#3c4f86", "#1f7a8c"],
    radius: [22, 14],
    texture: vignette(0.5),
    ambient: "spores",
  },
  {
    key: "blocks",
    game: "Minecraft",
    accent: "#7fcf4e",
    background: "#13120f",
    tint: "#a08a66",
    orbs: ["#8a6a3c", "#4b8a2c", "#3f7fb0"],
    radius: [3, 2],
    texture: grid(40, "rgb(255 255 255 / 0.028)"),
    ambient: "pixels",
  },
  {
    key: "grace",
    game: "Elden Ring",
    accent: "#e2bd6b",
    background: "#100f0c",
    tint: "#b59a62",
    orbs: ["#e0a83c", "#9a6f1f", "#4f5a3a"],
    radius: [10, 6],
    texture: "radial-gradient(ellipse 60% 45% at 50% 0%, rgb(226 189 107 / 0.1), transparent)",
    ambient: "embers",
  },
  {
    key: "ancients",
    game: "Dota 2",
    accent: "#ef6a4c",
    background: "#110e10",
    tint: "#a8685a",
    orbs: ["#ff5a2c", "#b3261a", "#2f8a4c"],
    radius: [8, 6],
    texture:
      "linear-gradient(115deg, rgb(47 138 76 / 0.09), transparent 38% 62%, rgb(214 60 36 / 0.11))",
    ambient: "embers",
  },
  {
    key: "tavern",
    game: "Hearthstone",
    accent: "#f2b04c",
    background: "#19110a",
    tint: "#c98a45",
    orbs: ["#f29a2e", "#7a3f1a", "#2d6fb3"],
    radius: [18, 12],
    texture: vignette(0.5),
    ambient: "dust",
  },
  {
    key: "farm",
    game: "Stardew Valley",
    accent: "#f5a3c0",
    background: "#10161a",
    tint: "#6fa3a0",
    orbs: ["#f28fb0", "#4d9a6a", "#3f7fc0"],
    radius: [12, 8],
    texture: "linear-gradient(rgb(63 127 192 / 0.1), transparent 45%, rgb(77 154 106 / 0.1))",
    ambient: "petals",
  },
] as const satisfies readonly ThemeSpec[];
export type Theme = (typeof THEMES)[number]["key"];
export const DEFAULT_THEME: Theme = "kunzite";

export const findTheme = (key: Theme): ThemeSpec =>
  THEMES.find((theme) => theme.key === key) ?? THEMES[0];

/** Сколько tint в панели, поверхности и приподнятом. */
const TINT = { pane: 3, surface: 8, raised: 15 };

/** Цвета темы как переменные CSS: их же берёт карточка в настройках. */
export function themeVars(theme: ThemeSpec): Record<string, string> {
  const { accent, background, tint = accent, shades, orbs, radius, texture } = theme;
  const mix = (part: number) => `color-mix(in oklab, ${background}, ${tint} ${part}%)`;
  const [rail, pane, surface, raised] = shades ?? [
    `color-mix(in oklab, ${background}, black 28%)`,
    mix(TINT.pane),
    mix(TINT.surface),
    mix(TINT.raised),
  ];
  return {
    "--color-primary": accent,
    "--color-background": background,
    "--color-rail": rail,
    "--color-pane": pane,
    "--color-surface": surface,
    "--color-raised": raised,
    ...(orbs && { "--orb-1": orbs[0], "--orb-2": orbs[1], "--orb-3": orbs[2] }),
    ...(texture && { "--texture": texture }),
    ...(radius && { "--radius-card": `${radius[0]}px`, "--radius-control": `${radius[1]}px` }),
  };
}

export const themeCss = (theme: ThemeSpec): string =>
  `html[data-theme="${theme.key}"]{${Object.entries(themeVars(theme))
    .map(([name, value]) => `${name}:${value}`)
    .join(";")}}`;

export const isLook = (value: unknown): value is Look => LOOKS.includes(value as Look);
export const isTheme = (value: unknown): value is Theme =>
  THEMES.some((theme) => theme.key === value);
export const isAccent = (value: unknown): value is string =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

/**
 * На акценте лежит тёмный текст, поэтому слишком тёмный свой цвет поднимаем до читаемой
 * светлоты: оттенок остаётся тем, что выбрали.
 */
export function readableAccent(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return THEMES[0].accent;
  const value = parseInt(match[1], 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  if (light >= 0.6) return hex.toLowerCase();
  const chroma = max - min;
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * light - 1));
  let hue = 0;
  if (chroma !== 0) {
    if (max === r) hue = ((g - b) / chroma) % 6;
    else if (max === g) hue = (b - r) / chroma + 2;
    else hue = (r - g) / chroma + 4;
  }
  hue = (hue + 6) % 6;
  // Обратно в hex: поле выбора цвета понимает только его.
  const c2 = (1 - Math.abs(2 * 0.62 - 1)) * saturation;
  const x = c2 * (1 - Math.abs((hue % 2) - 1));
  const m = 0.62 - c2 / 2;
  const sector = Math.floor(hue);
  const rgb = [
    [c2, x, 0],
    [x, c2, 0],
    [0, c2, x],
    [0, x, c2],
    [x, 0, c2],
    [c2, 0, x],
  ][sector];
  return `#${rgb
    .map((part) =>
      Math.round((part + m) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export interface Appearance {
  look: Look;
  theme: Theme;
  /** Свой цвет акцента поверх темы, null — цвет темы. */
  accent: string | null;
}
