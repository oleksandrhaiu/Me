import "server-only";
import { readText } from "@/lib/api";
import { t } from "@/lib/i18n";
import { isEmoji, takeEmoji } from "@/lib/rules/emoji";
import { RuleError } from "@/lib/rules/error";
import { isDay, readSchedule } from "@/lib/rules/habit-days";
import { isGoal, MAX_GOAL, MAX_UNIT } from "@/lib/rules/habit-goal";
import { isPart } from "@/lib/rules/habit-part";
import { isListColor } from "@/lib/rules/list-color";
import type { HabitPatch } from "@/lib/rules/optimistic";
import { readHabitLink } from "@/lib/today/habits";

/** Поля привычки из запроса: только те, что пришли. */
export function readHabit(body: Record<string, unknown>): HabitPatch {
  const patch: HabitPatch = {};
  if (body.name !== undefined) {
    const name = readText(body.name, 60);
    if (!name) throw new RuleError(t("Напиши название привычки"), 400);
    // Смайлик в названии — это смайлик привычки. Кроме него ничего нет — оставляем как есть.
    const { name: rest, emoji } = takeEmoji(name);
    patch.name = rest.trim() || name;
    if (emoji && rest.trim()) patch.emoji = emoji;
  }
  // «Без смайлика» от старой формы не отменяет тот, что нашёлся в названии.
  if (body.emoji !== undefined && !(body.emoji === null && patch.emoji)) {
    if (body.emoji !== null && !isEmoji(body.emoji)) {
      throw new RuleError(t("Нужен один смайлик"), 400);
    }
    patch.emoji = body.emoji;
  }
  if (body.color !== undefined) {
    if (body.color !== null && !isListColor(body.color)) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    patch.color = body.color;
  }
  if (body.part !== undefined) {
    if (body.part !== null && !isPart(body.part)) throw new RuleError(t("Неверный запрос"), 400);
    patch.part = body.part;
  }
  if (body.goal !== undefined) {
    if (body.goal !== null && !isGoal(body.goal)) {
      throw new RuleError(t("Цель — целое число до {0}", MAX_GOAL), 400);
    }
    patch.goal = body.goal;
  }
  if (body.unit !== undefined) {
    patch.unit = body.unit === null ? null : readText(body.unit, MAX_UNIT) || null;
  }
  if (body.step !== undefined) {
    if (!isGoal(body.step)) throw new RuleError(t("Неверный запрос"), 400);
    patch.step = body.step;
  }
  if (body.weekdays !== undefined) {
    const schedule = readSchedule(body.weekdays);
    if (schedule === undefined) throw new RuleError(t("Выбери хотя бы один день"), 400);
    patch.weekdays = schedule;
  }
  if (body.link !== undefined) {
    const link = readHabitLink(body.link);
    if (link === undefined) throw new RuleError(t("Неверный запрос"), 400);
    patch.link = link;
  }
  if (body.remind !== undefined) {
    const { remind } = body;
    const valid = typeof remind === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(remind);
    if (remind !== null && !valid) throw new RuleError(t("Неверный запрос"), 400);
    patch.remind = remind as string | null;
  }
  for (const key of ["starts", "ends"] as const) {
    const day = body[key];
    if (day === undefined) continue;
    if (day !== null && !isDay(day)) throw new RuleError(t("Неверный запрос"), 400);
    patch[key] = day;
  }
  return patch;
}
