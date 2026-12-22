/**
 * Частицы за экраном: снег и эффекты тем. Здесь только числа, рисует всё один движок
 * (components/ambient/engine.ts). Новый эффект — новая запись, код движка не меняется.
 */

type Range = readonly [from: number, to: number];

export interface Layer {
  /** Сколько частиц на миллион точек экрана. */
  count: number;
  shape: "dot" | "square" | "streak" | "petal";
  /** Цвет в CSS: можно var(--color-primary). */
  color: string;
  /** Поперечник в точках, у streak — длина. */
  size: Range;
  /** Точек в секунду, вниз. Меньше нуля — вверх. */
  fall: Range;
  /** Снос вбок, точек в секунду. */
  drift: Range;
  /** Размах покачивания, точек. */
  sway?: number;
  alpha: Range;
  /** Мягкость края: 0 — чёткий, 1 — только сияние. */
  soft?: number;
  /** Мерцает. */
  twinkle?: boolean;
}

export const AMBIENTS = {
  // Снято с LeetCode: около 175 снежинок на миллион точек, 30–65 точек в секунду, почти без
  // сноса, крупные размыты и еле видны. Размытые падают не медленнее
  // чётких: медленные будто зависали посреди экрана.
  snow: [
    {
      count: 90,
      shape: "dot",
      color: "#fff",
      size: [1, 1.8],
      fall: [30, 55],
      drift: [-9, 9],
      alpha: [0.2, 0.55],
      soft: 0.2,
    },
    {
      count: 60,
      shape: "dot",
      color: "#fff",
      size: [1.8, 3],
      fall: [40, 66],
      drift: [-9, 10],
      alpha: [0.35, 0.6],
      soft: 0.35,
    },
    {
      count: 18,
      shape: "dot",
      color: "#fff",
      size: [8, 15],
      fall: [38, 62],
      drift: [-5, 5],
      alpha: [0.06, 0.13],
      soft: 0.9,
    },
  ],
  // Подвал: слёзы и капли крови падают, в свете лампы висит пыль.
  tears: [
    {
      count: 16,
      shape: "dot",
      color: "#8fd3ff",
      size: [5, 10],
      fall: [70, 130],
      drift: [-6, 6],
      alpha: [0.4, 0.75],
      soft: 0.4,
    },
    {
      count: 12,
      shape: "dot",
      color: "#ff3b3b",
      size: [4, 9],
      fall: [55, 110],
      drift: [-6, 6],
      alpha: [0.4, 0.75],
      soft: 0.4,
    },
    {
      count: 70,
      shape: "dot",
      color: "#ffd9a0",
      size: [1.5, 3.4],
      fall: [-6, 12],
      drift: [-9, 9],
      sway: 18,
      alpha: [0.4, 0.9],
      soft: 0.4,
      twinkle: true,
    },
    {
      count: 12,
      shape: "dot",
      color: "var(--orb-1)",
      size: [18, 40],
      fall: [-8, 8],
      drift: [-5, 5],
      sway: 22,
      alpha: [0.16, 0.3],
      soft: 1,
    },
  ],
  rain: [
    {
      count: 70,
      shape: "streak",
      color: "#5ff4ff",
      size: [18, 40],
      fall: [420, 640],
      drift: [-20, -20],
      alpha: [0.12, 0.34],
    },
    {
      count: 16,
      shape: "streak",
      color: "#ff2a6d",
      size: [22, 48],
      fall: [520, 740],
      drift: [-20, -20],
      alpha: [0.14, 0.34],
    },
  ],
  embers: [
    {
      count: 40,
      shape: "dot",
      color: "var(--orb-1)",
      size: [2, 4.5],
      fall: [-52, -18],
      drift: [-8, 14],
      sway: 14,
      alpha: [0.5, 0.95],
      soft: 0.6,
      twinkle: true,
    },
    {
      count: 12,
      shape: "dot",
      color: "var(--color-primary)",
      size: [12, 26],
      fall: [-24, -10],
      drift: [-6, 8],
      sway: 18,
      alpha: [0.1, 0.2],
      soft: 1,
    },
  ],
  spores: [
    {
      count: 40,
      shape: "dot",
      color: "var(--color-primary)",
      size: [2, 5],
      fall: [-14, 6],
      drift: [-6, 6],
      sway: 22,
      alpha: [0.35, 0.8],
      soft: 0.6,
      twinkle: true,
    },
    {
      count: 12,
      shape: "dot",
      color: "var(--orb-3)",
      size: [16, 36],
      fall: [-8, 4],
      drift: [-4, 4],
      sway: 26,
      alpha: [0.12, 0.24],
      soft: 1,
    },
  ],
  dust: [
    {
      count: 60,
      shape: "dot",
      color: "#e8d3b0",
      size: [1.2, 3],
      fall: [-5, 9],
      drift: [-7, 7],
      sway: 16,
      alpha: [0.25, 0.65],
      soft: 0.4,
      twinkle: true,
    },
    {
      count: 8,
      shape: "dot",
      color: "var(--orb-1)",
      size: [14, 28],
      fall: [-5, 5],
      drift: [-4, 4],
      sway: 20,
      alpha: [0.1, 0.18],
      soft: 1,
    },
  ],
  pixels: [
    {
      count: 24,
      shape: "square",
      color: "var(--color-primary)",
      size: [4, 8],
      fall: [-18, -6],
      drift: [-3, 3],
      sway: 8,
      alpha: [0.25, 0.6],
      twinkle: true,
    },
    {
      count: 10,
      shape: "square",
      color: "var(--orb-1)",
      size: [5, 10],
      fall: [-14, -5],
      drift: [-3, 3],
      sway: 8,
      alpha: [0.2, 0.45],
    },
  ],
  petals: [
    {
      count: 26,
      shape: "petal",
      color: "var(--color-primary)",
      size: [8, 14],
      fall: [16, 36],
      drift: [8, 28],
      sway: 26,
      alpha: [0.4, 0.8],
    },
  ],
} as const satisfies Record<string, readonly Layer[]>;

export type Ambient = keyof typeof AMBIENTS;

/** Зима — с 1 декабря по конец февраля. День приходит с сервера (day_date). */
export const isWinter = (dayDate: string) => [12, 1, 2].includes(Number(dayDate.slice(5, 7)));
