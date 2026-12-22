/** Снег и пепел: здесь только числа, рисует их components/snow. */

type Range = readonly [from: number, to: number];

export interface SnowLayer {
  /** Сколько снежинок на миллион точек экрана. */
  count: number;
  /** Поперечник в точках. */
  size: Range;
  /** Точек в секунду, вниз. */
  fall: Range;
  /** Снос вбок, точек в секунду. */
  drift: Range;
  alpha: Range;
  /** Мягкость края: 0 — чёткий, 1 — только сияние. */
  soft: number;
  /** Цвет, по умолчанию белый. */
  color?: string;
}

/** Сколько снега: выбирают на устройстве. */
export const SNOW_LEVELS = ["off", "faint", "fine", "light"] as const;
export type SnowLevel = (typeof SNOW_LEVELS)[number];
export const DEFAULT_SNOW: SnowLevel = "light";

/** Прежний выключатель хранил on и off. */
export function readSnowLevel(saved: string | null, live: boolean): SnowLevel {
  if (saved === null) return live ? DEFAULT_SNOW : "off";
  return SNOW_LEVELS.find((level) => level === saved) ?? DEFAULT_SNOW;
}

/**
 * Характер как у LeetCode, но намного реже: снежинок на миллион точек 22, 40 и 55. Почти без сноса.
 * faint — отдельные точки и без шапок, fine — только мелкий, light — разный, с крупными размытыми.
 * Размытые падают не медленнее чётких: медленные будто зависали посреди экрана.
 */
export const SNOW: Record<Exclude<SnowLevel, "off">, readonly SnowLayer[]> = {
  faint: [
    { count: 16, size: [1, 1.8], fall: [26, 46], drift: [-7, 7], alpha: [0.2, 0.45], soft: 0.2 },
    { count: 6, size: [1.8, 2.6], fall: [34, 54], drift: [-7, 8], alpha: [0.3, 0.5], soft: 0.35 },
  ],
  fine: [
    { count: 30, size: [1, 1.7], fall: [30, 52], drift: [-9, 9], alpha: [0.2, 0.5], soft: 0.2 },
    { count: 10, size: [1.6, 2.2], fall: [38, 60], drift: [-9, 10], alpha: [0.3, 0.55], soft: 0.3 },
  ],
  light: [
    { count: 29, size: [1, 1.8], fall: [30, 55], drift: [-9, 9], alpha: [0.2, 0.55], soft: 0.2 },
    { count: 20, size: [1.8, 3], fall: [40, 66], drift: [-9, 10], alpha: [0.35, 0.6], soft: 0.35 },
    { count: 6, size: [8, 15], fall: [38, 62], drift: [-5, 5], alpha: [0.06, 0.13], soft: 0.9 },
  ],
};

/** Пепел темы Silent Hill: редкий и медленный, изредка тлеющий. */
export const ASH: readonly SnowLayer[] = [
  {
    count: 40,
    size: [1.5, 3.5],
    fall: [14, 34],
    drift: [-16, 5],
    alpha: [0.25, 0.6],
    soft: 0.4,
    color: "#c9cecb",
  },
  {
    count: 5,
    size: [1.5, 3],
    fall: [10, 26],
    drift: [-12, 5],
    alpha: [0.5, 0.85],
    soft: 0.5,
    color: "#e07a3c",
  },
];

/** Зима — с 1 декабря по конец февраля. День приходит с сервера (day_date). */
export const isWinter = (dayDate: string) => [12, 1, 2].includes(Number(dayDate.slice(5, 7)));

/** Ширина кусочка шапки, который можно счистить отдельно. */
export const CAP_CELL_PX = 6;
/** На сколько от курсора счищается снег: до CORE — весь, дальше горкой. */
const CORE_PX = 9;
const EDGE_PX = 20;

/** Счищает снег на пути курсора. cells — высота кусочков, 0–1. Возвращает, сколько снято. */
export function sweep(cells: number[], from: number, to: number): number {
  const [left, right] = [Math.min(from, to), Math.max(from, to)];
  let taken = 0;
  for (let index = 0; index < cells.length; index += 1) {
    const x = (index + 0.5) * CAP_CELL_PX;
    const away = Math.max(left - x, x - right, 0);
    const rest = Math.min(1, Math.max(0, (away - CORE_PX) / (EDGE_PX - CORE_PX)));
    if (rest >= cells[index]) continue;
    taken += cells[index] - rest;
    cells[index] = rest;
  }
  return taken;
}

/** Снег снова нападал на step. true — шапка опять целая. */
export function refill(cells: number[], step: number): boolean {
  let whole = true;
  for (let index = 0; index < cells.length; index += 1) {
    cells[index] = Math.min(1, cells[index] + step);
    if (cells[index] < 1) whole = false;
  }
  return whole;
}
