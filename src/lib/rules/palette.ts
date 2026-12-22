/**
 * Цвета того, что что-то значит: сделано, приоритеты, очки, сроки, серии. Набор (palette) красит все
 * сразу, поверх него у каждой роли может быть свой цвет (settings.colors). Сами наборы — в globals.css,
 * роль — переменная --color-<роль>, в разметке bg-done, text-high и так далее.
 */
import { modeOf } from "./appearance";

/** bright — разные цвета; calm — они же, но приглушённые; theme — всё оттенками акцента. */
export const PALETTES = ["bright", "calm", "theme"] as const;
export type Palette = (typeof PALETTES)[number];
export const DEFAULT_PALETTE: Palette = "bright";

export const ROLES = [
  "done",
  "high",
  "mid",
  "low",
  "pts-light",
  "pts-easy",
  "pts-medium",
  "pts-hard",
  "late",
  "today",
  "streak",
] as const;
export type Role = (typeof ROLES)[number];
export type Colors = Partial<Record<Role, string>>;

export const isPalette = (value: unknown): value is Palette => PALETTES.includes(value as Palette);

/** Свои цвета из базы или запроса. Чужие ключи и не цвета отбрасываем. */
export function readColors(value: unknown): Colors {
  if (typeof value !== "object" || value === null) return {};
  const from = value as Record<string, unknown>;
  const colors: Colors = {};
  for (const role of ROLES) {
    const color = from[role];
    if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) {
      colors[role] = color.toLowerCase();
    }
  }
  return colors;
}

/** Свой цвет читается в любой теме: на светлой он не светлее, на тёмной не темнее нужного. */
export const roleCss = (color: string, theme: string): string =>
  modeOf(theme) === "light"
    ? `oklch(from ${color} min(l, 0.56) c h)`
    : `oklch(from ${color} max(l, 0.62) c h)`;
