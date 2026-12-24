import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { MAX_HARD_TASKS, type Difficulty } from "./points";
import { addDays, zonedInstant } from "./time";

/** 0 — без приоритета, 3 — высокий. */
export const PRIORITIES = [3, 2, 1, 0] as const;
export type Priority = (typeof PRIORITIES)[number];

export const isPriority = (value: unknown): value is Priority =>
  PRIORITIES.includes(value as Priority);

export const MAX_DAYS_AHEAD = 730;
/** Прошедшую дату можно поставить, дело будет просроченным. */
export const MAX_DAYS_BACK = 365;

/** Дело можно запланировать на любой день, кроме очень далёких, или оставить без даты. */
export function readTaskDay(value: unknown, today: string): string | null {
  if (value === null) return null;
  const isDate =
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value);
  if (!isDate) throw new RuleError(t("Неверная дата"), 400);
  if (value < addDays(today, -MAX_DAYS_BACK)) throw new RuleError(t("Слишком давняя дата"), 422);
  if (value > addDays(today, MAX_DAYS_AHEAD)) throw new RuleError(t("Слишком далёкая дата"), 422);
  return value;
}

/** Иначе всё подряд стало бы «сложным». */
export function assertHardTask(difficulty: Difficulty, hardTotal: number) {
  if (difficulty === "hard" && hardTotal >= MAX_HARD_TASKS) {
    throw new RuleError(t("Сложных задач в день не больше {0}", MAX_HARD_TASKS));
  }
}

/** Сложность нельзя поднять задним числом, когда время уже потрачено. */
export function assertCanRate(done: boolean, focusSeconds: number) {
  if (done || focusSeconds > 0) {
    throw new RuleError(t("Сложность меняется только до начала работы"));
  }
}

export const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;

/** Метки без решётки и повторов: «Дом» и «дом» — одна метка. */
export function readTags(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string")) {
    throw new RuleError(t("Неверный запрос"), 400);
  }
  const tags = new Map<string, string>();
  for (const item of value as string[]) {
    const tag = item.trim().replace(/^#+/, "").trim();
    if (tag.length > MAX_TAG_LENGTH) {
      throw new RuleError(t("Метка не длиннее {0} символов", MAX_TAG_LENGTH), 422);
    }
    if (tag && !tags.has(tag.toLowerCase())) tags.set(tag.toLowerCase(), tag);
  }
  if (tags.size > MAX_TAGS) throw new RuleError(t("Не больше {0} меток", MAX_TAGS), 422);
  return [...tags.values()];
}

/** Вложенность одна: у подзадачи своих подзадач нет. */
export function assertParent(
  id: string | undefined,
  parent: { id: string; parent_id: string | null },
  hasSubtasks: boolean,
) {
  if (parent.id === id || parent.parent_id !== null || hasSubtasks) {
    throw new RuleError(t("Подзадачу можно вложить только в обычную задачу"));
  }
}

/** Сначала закреплённые, потом важные, дальше по порядку добавления. */
export function byPriority<T extends { priority: number; pinned: boolean }>(tasks: T[]): T[] {
  return tasks.toSorted((a, b) => Number(b.pinned) - Number(a.pinned) || b.priority - a.priority);
}

/** Время задачи прошло, а она не сделана. Задача без времени просрочена только на следующий день. */
export function duePassed(
  { day, time, done }: { day: string | null; time?: string | null; done?: boolean },
  timeZone: string,
  now: number,
): boolean {
  if (!day || !time || done) return false;
  return now >= zonedInstant(day, time, timeZone).getTime() + 60_000;
}
