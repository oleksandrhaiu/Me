/**
 * Оформление аккаунта: вид, тема и свой цвет акцента. Хранится в settings и идёт за человеком
 * на все устройства. Как это рисуется — components/appearance.tsx и globals.css.
 */

export const LOOKS = ["live", "minimal"] as const;
export type Look = (typeof LOOKS)[number];
export const DEFAULT_LOOK: Look = "live";

interface ThemeSpec {
  key: string;
  accent: string;
  background: string;
  /** Полоса меню, панель, поверхность, приподнятое. У основной темы они в globals.css. */
  shades?: readonly [rail: string, pane: string, surface: string, raised: string];
  /** Туман и пепел за карточками. Снега у такой темы нет. */
  fog?: boolean;
}

/**
 * Все темы. Новая — одна запись здесь и название в settings/theme-names.ts: стили и превью
 * соберутся сами.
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
  // Темы с эффектом — в конце списка.
  {
    key: "silent-hill",
    accent: "#d98a63",
    background: "#161919",
    shades: ["#101212", "#1a1e1d", "#212625", "#2c3231"],
    fog: true,
  },
] as const satisfies readonly ThemeSpec[];
export type Theme = (typeof THEMES)[number]["key"];
export const DEFAULT_THEME: Theme = "kunzite";

export const findTheme = (key: Theme): ThemeSpec =>
  THEMES.find((theme) => theme.key === key) ?? findTheme(DEFAULT_THEME);

/** Цвета темы как переменные CSS: их же берёт карточка в настройках. */
export function themeVars({ accent, background, shades, fog }: ThemeSpec): Record<string, string> {
  return {
    "--color-primary": accent,
    "--color-background": background,
    ...(shades && {
      "--color-rail": shades[0],
      "--color-pane": shades[1],
      "--color-surface": shades[2],
      "--color-raised": shades[3],
    }),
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
 * светлоты: оттенок остаётся тем, что выбрали.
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

export interface Appearance {
  look: Look;
  theme: Theme;
  /** Свой цвет акцента поверх темы, null — цвет темы. */
  accent: string | null;
}
