/**
 * Оформление аккаунта: вид, тема и свой цвет акцента. Хранится в settings и идёт за человеком
 * на все устройства. Как это рисуется — components/appearance.tsx и globals.css.
 */

import type { Colors, Palette } from "./palette";

export const LOOKS = ["live", "minimal"] as const;
export type Look = (typeof LOOKS)[number];
export const DEFAULT_LOOK: Look = "minimal";

interface ThemeSpec {
  key: string;
  accent: string;
  background: string;
  /** Полоса меню, панель, поверхность, приподнятое. */
  shades: readonly [rail: string, pane: string, surface: string, raised: string];
  /** Тихий текст. */
  muted?: string;
  /** Подложка списков и карточек, если не общая. */
  tile?: string;
  /** Туман и пепел за карточками. Снега у такой темы нет. */
  fog?: boolean;
}

/** Тихий текст прежних тем. */
const OLD_MUTED = "#b8b0c4";

/**
 * Все темы. Новая — одна запись здесь и название в settings/theme-names.ts: стили и превью
 * соберутся сами. Первая — основная, её же цвета стоят в globals.css. Первые пять спокойные:
 * нейтральный фон и приглушённый акцент.
 */
export const THEMES = [
  {
    key: "gloria",
    accent: "#82b6ee",
    background: "#0e1318",
    shades: ["#0a0e12", "#11171d", "#161d24", "#212a33"],
    muted: "#a3afba",
  },
  {
    key: "cloud",
    accent: "#d3dbe2",
    background: "#141618",
    shades: ["#0f1113", "#181a1d", "#1c1f22", "#282c30"],
    muted: "#a5abb1",
  },
  {
    key: "dawn",
    accent: "#eca57a",
    background: "#161210",
    shades: ["#110e0c", "#1b1613", "#201a17", "#2d2521"],
    muted: "#b5a79e",
  },
  {
    key: "pine",
    accent: "#a5c48a",
    background: "#101411",
    shades: ["#0c0f0d", "#141915", "#181e19", "#232b25"],
    muted: "#a3ada3",
  },
  {
    key: "ink",
    accent: "#5e94f5",
    background: "#0b0c0f",
    shades: ["#08090b", "#0f1115", "#14161a", "#1f2228"],
    muted: "#a0a5ae",
  },
  {
    key: "ocean",
    accent: "#5b9dff",
    background: "#0f1419",
    shades: ["#0b0f14", "#121821", "#18202b", "#212b38"],
  },
  {
    key: "kunzite",
    accent: "#9d6bff",
    background: "#14111a",
    shades: ["#0f0c15", "#17131f", "#1e1926", "#282134"],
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
  // Темы с эффектом — в конце списка.
  {
    key: "silent-hill",
    accent: "#d98a63",
    background: "#161919",
    shades: ["#101212", "#1a1e1d", "#212625", "#2c3231"],
    fog: true,
  },
  // Светлые: ключ кончается на -light, по нему globals.css ставит тёмный текст и мягкие тени. Имя до
  // -light — тёмная пара. Фон у них с лёгким оттенком, карточки белые: на чистом белом всё сливается и не видно снега.
  // Панель и листы — чуть темнее фона: иначе белые карточки на них не видны.
  {
    key: "gloria-light",
    accent: "#2866ae",
    background: "#eff3f8",
    shades: ["#e6ecf3", "#eaf0f6", "#ffffff", "#ffffff"],
    muted: "#566471",
    tile: "#ffffff",
  },
  {
    key: "cloud-light",
    accent: "#45525f",
    background: "#f3f4f6",
    shades: ["#eaecef", "#eef0f2", "#ffffff", "#ffffff"],
    muted: "#5b636c",
    tile: "#ffffff",
  },
  {
    key: "dawn-light",
    accent: "#ab4c1c",
    background: "#faf5ef",
    shades: ["#f3ebe2", "#f6f0e8", "#ffffff", "#ffffff"],
    muted: "#6f6258",
    tile: "#ffffff",
  },
  {
    key: "pine-light",
    accent: "#3d6b35",
    background: "#f2f6ef",
    shades: ["#e8eee3", "#edf2e9", "#ffffff", "#ffffff"],
    muted: "#5a6656",
    tile: "#ffffff",
  },
  {
    key: "ink-light",
    accent: "#2356cf",
    background: "#f3f5fa",
    shades: ["#e9edf5", "#eef1f8", "#ffffff", "#ffffff"],
    muted: "#59626f",
    tile: "#ffffff",
  },
  {
    key: "mint-light",
    accent: "#0c6e64",
    background: "#eff7f5",
    shades: ["#e3f0ec", "#e9f4f0", "#ffffff", "#ffffff"],
    muted: "#546863",
    tile: "#ffffff",
  },
  {
    key: "rose-light",
    accent: "#b02e6b",
    background: "#fcf3f7",
    shades: ["#f6e8ef", "#f9eef3", "#ffffff", "#ffffff"],
    muted: "#705c66",
    tile: "#ffffff",
  },
  {
    key: "kunzite-light",
    accent: "#6a3fd0",
    background: "#f6f3fc",
    shades: ["#ece6f8", "#f1ecfa", "#ffffff", "#ffffff"],
    muted: "#655d75",
    tile: "#ffffff",
  },
] as const satisfies readonly ThemeSpec[];
export type Theme = (typeof THEMES)[number]["key"];
export const DEFAULT_THEME: Theme = "gloria";

export const findTheme = (key: Theme): ThemeSpec =>
  THEMES.find((theme) => theme.key === key) ?? findTheme(DEFAULT_THEME);

/** Тёмная или светлая: у каждой свои темы. */
export const MODES = ["dark", "light"] as const;
export type Mode = (typeof MODES)[number];
export const modeOf = (key: string): Mode => (key.endsWith("-light") ? "light" : "dark");
export const themesOf = (mode: Mode) => THEMES.filter(({ key }) => modeOf(key) === mode);

/** Та же тема в другом варианте. Нет пары — основная тема этого варианта. */
export function pairOf(key: Theme, mode: Mode): Theme {
  if (modeOf(key) === mode) return key;
  const pair = mode === "light" ? `${key}-light` : key.replace(/-light$/, "");
  const themes = themesOf(mode);
  return (themes.find((theme) => theme.key === pair) ?? themes[0]).key;
}

/** Цвета темы как переменные CSS: их же берёт карточка в настройках. */
export function themeVars({
  accent,
  background,
  shades,
  muted = OLD_MUTED,
  tile,
  fog,
}: ThemeSpec): Record<string, string> {
  return {
    "--color-primary": accent,
    "--color-background": background,
    "--color-rail": shades[0],
    "--color-pane": shades[1],
    "--color-surface": shades[2],
    "--color-raised": shades[3],
    "--color-muted": muted,
    ...(tile && { "--color-tile": tile }),
    // Туман и пепел проходят под карточками: сквозь текст ничего не летает.
    ...(fog && {
      "--fog": "url(/themes/fog.svg)",
      "--fog-drift": "fog-drift",
      "--color-tile": "var(--color-surface)",
      "--color-field": "var(--color-raised)",
    }),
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
 * светлоты: оттенок остаётся тем, что выбрали. В светлых темах его затемняет accentCss.
 */
export function readableAccent(hex: string): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) return findTheme(DEFAULT_THEME).accent;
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

/** Свой цвет в CSS. В светлой теме на нём белый текст, поэтому он не светлее 0.52. */
export const accentCss = (accent: string, theme: string): string =>
  modeOf(theme) === "light" ? `oklch(from ${accent} min(l, 0.52) c h)` : accent;

/** Cookie с темой: по ней сервер красит строку состояния телефона. */
export const THEME_COOKIE = "theme";

export interface Appearance {
  /** Набор цветов для приоритетов, очков и галочек, поверх него — свои (rules/palette.ts). */
  palette: Palette;
  colors: Colors;
  look: Look;
  theme: Theme;
  /** Свой цвет акцента поверх темы, null — цвет темы. */
  accent: string | null;
}
