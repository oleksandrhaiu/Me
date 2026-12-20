/**
 * Цвет списка или папки вместо эмодзи: эмодзи на Windows и в разных шрифтах выглядят по-разному
 * и долго ищутся. Восемь спокойных цветов под тёмный фон, null — без цвета (серый).
 */
export const LIST_COLORS = {
  violet: "#a78bfa",
  blue: "#60a5fa",
  teal: "#2dd4bf",
  green: "#4ade80",
  amber: "#fbbf24",
  coral: "#fb8a6b",
  rose: "#f472b6",
  slate: "#94a3b8",
} as const;
export type ListColor = keyof typeof LIST_COLORS;
export const LIST_COLOR_KEYS = Object.keys(LIST_COLORS) as ListColor[];

export const isListColor = (value: unknown): value is ListColor =>
  typeof value === "string" && value in LIST_COLORS;

/** Цвет из запроса или базы: неизвестное — без цвета. */
export const readListColor = (value: unknown): ListColor | null =>
  isListColor(value) ? value : null;
