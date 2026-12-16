import { RuleError } from "./error";
import { MAX_HARD_TASKS, type Difficulty } from "./points";
import { addDays } from "./time";

/** 0 — без приоритета, 3 — высокий. */
export const PRIORITIES = [3, 2, 1, 0] as const;
export type Priority = (typeof PRIORITIES)[number];

export const isPriority = (value: unknown): value is Priority =>
  PRIORITIES.includes(value as Priority);

const MAX_DAYS_AHEAD = 730;

/** Дело можно запланировать на сегодня, на будущее или оставить без даты. */
export function readTaskDay(value: unknown, today: string): string | null {
  if (value === null) return null;
  const isDate =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  if (!isDate) throw new RuleError("Неверная дата", 400);
  if (value < today) throw new RuleError("Эта дата уже прошла", 422);
  if (value > addDays(today, MAX_DAYS_AHEAD)) throw new RuleError("Слишком далёкая дата", 422);
  return value;
}

/** Иначе всё подряд стало бы «сложным». */
export function assertHardTask(difficulty: Difficulty, hardTotal: number) {
  if (difficulty === "hard" && hardTotal >= MAX_HARD_TASKS) {
    throw new RuleError(`Сложных дел в день не больше ${MAX_HARD_TASKS}`);
  }
}

/** Сложность нельзя поднять задним числом, когда время уже потрачено. */
export function assertCanRate(done: boolean, focusSeconds: number) {
  if (done || focusSeconds > 0) {
    throw new RuleError("Сложность меняется только до начала работы");
  }
}

/** Сначала важные, внутри одного приоритета по порядку добавления. */
export function byPriority<T extends { priority: number }>(tasks: T[]): T[] {
  return tasks.toSorted((a, b) => b.priority - a.priority);
}
