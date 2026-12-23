import { DEFAULT_THEME, findTheme, type Theme } from "./appearance";

/**
 * Иконка iPhone в цветах темы: тот же знак, что в public/icons/mark.svg, но круги берут оттенок акцента, а
 * подложка — фон темы. Тёплая точка света внизу одна у всех. iPhone запоминает иконку, когда сайт
 * добавляют на экран «Домой», и потом её не меняет.
 */

type Lch = [lightness: number, chroma: number, hue: number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** Hex в OKLCH: в нём оттенок меняется, а светлота на глаз остаётся прежней. */
export function toLch(hex: string): Lch {
  const [r, g, b] = [1, 3, 5].map((at) => toLinear(parseInt(hex.slice(at, at + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(x, y),
    Math.atan2(y, x),
  ];
}

export function toHex([lightness, chroma, hue]: Lch): string {
  const [x, y] = [chroma * Math.cos(hue), chroma * Math.sin(hue)];
  const l = (lightness + 0.3963377774 * x + 0.2158037573 * y) ** 3;
  const m = (lightness - 0.1055613458 * x - 0.0638541728 * y) ** 3;
  const s = (lightness - 0.0894841775 * x - 1.291485548 * y) ** 3;
  return `#${[
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
    .map((c) =>
      Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, c)))) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Круги знака снаружи внутрь: радиус и цвета сверху вниз, как в mark.svg. */
const RINGS = [
  { r: 50, from: "#3f6fb8", to: "#27477f" },
  { r: 38, from: "#6fa6ec", to: "#4a80d0" },
  { r: 26, from: "#b4d6fb", to: "#86b8f3" },
];
const LIGHT = { r: 14, from: "#fff6e2", to: "#f8d592" };

/** Круги того же знака в оттенке акцента: светлота прежняя, насыщенность — как у темы. */
function ringsOf(accent: string) {
  const [, chroma, hue] = toLch(accent);
  const [, usual] = toLch(findTheme(DEFAULT_THEME).accent);
  const more = Math.min(1.6, chroma / usual);
  const tint = (hex: string) => {
    const [l, c] = toLch(hex);
    return toHex([l, c * more, hue]);
  };
  return [...RINGS.map(({ r, from, to }) => ({ r, from: tint(from), to: tint(to) })), LIGHT];
}

/** Сам знак: квадрат 100 на 100. */
function markOf(theme: Theme, accent: string | null): string {
  const rings = ringsOf(accent ?? findTheme(theme).accent);
  const defs = rings.map(
    ({ r, from, to }, at) =>
      `<linearGradient id="g${at}" gradientUnits="userSpaceOnUse" x1="50" y1="${100 - 2 * r}" x2="50" y2="100"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`,
  );
  const circles = rings.map(
    ({ r }, at) => `<circle cx="50" cy="${100 - r}" r="${r}" fill="url(#g${at})"/>`,
  );
  return `<defs>${defs.join("")}</defs>${circles.join("")}`;
}

export function iconSvg(theme: Theme, accent: string | null): string {
  const { background } = findTheme(theme);
  // Знак занимает две трети подложки: углы iPhone скругляет сам.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="-25 -25 150 150"><rect x="-25" y="-25" width="150" height="150" fill="${background}"/>${markOf(theme, accent)}</svg>`;
}

export const DESKTOP_ICON_SIDE = 512;

/**
 * Иконка приложения для Mac и Windows. В Windows это сам круглый знак, как в icon.ico, а в Dock — плитка
 * со скруглёнными углами и полями вокруг, как у остальных программ: сам Dock углы не обрезает.
 */
export function desktopIconSvg(theme: Theme, accent: string | null, windows: boolean): string {
  const { background } = findTheme(theme);
  const box = windows ? "0 0 100 100" : "-38 -38 176 176";
  const plate = windows
    ? ""
    : `<rect x="-21" y="-21" width="142" height="142" rx="32" fill="${background}" stroke="#808080" stroke-opacity=".25"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${DESKTOP_ICON_SIDE}" height="${DESKTOP_ICON_SIDE}" viewBox="${box}">${plate}${markOf(theme, accent)}</svg>`;
}

/** Выбор иконки приложения: одна из тем или «как тема сейчас». */
export type DesktopIcon = Theme | "theme";
/** Адрес иконки. У каждой темы и цвета он свой, иначе телефон взял бы прежнюю из памяти. */
export function iconHref(theme: Theme, accent: string | null = null): string {
  if (theme === DEFAULT_THEME && !accent) return "/icons/apple-touch-icon.png";
  return `/api/icon?theme=${theme}${accent ? `&accent=${accent.slice(1)}` : ""}`;
}
