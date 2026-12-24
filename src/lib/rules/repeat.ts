import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { addDays, isWeekend } from "./time";

export const REPEATS = ["daily", "weekdays", "weekly", "monthly"] as const;
export type Repeat = (typeof REPEATS)[number];

/** За сколько минут до срока напомнить. 0 — в само время. */
export const REMINDS = [0, 5, 10, 15, 30, 60, 120, 1440, 2880] as const;
export type Remind = (typeof REMINDS)[number];

export const isRepeat = (value: unknown): value is Repeat => REPEATS.includes(value as Repeat);
export const isRemind = (value: unknown): value is Remind => REMINDS.includes(value as Remind);

/** Напоминания задачи по возрастанию, без повторов. undefined — чужое число. */
export function readReminds(value: unknown): Remind[] | undefined {
  if (!Array.isArray(value) || !value.every(isRemind)) return undefined;
  return [...new Set(value)].toSorted((a, b) => a - b);
}

/** Столько напоминаний в день хватит и для воды. */
export const MAX_TIMES_A_DAY = 24;

/** Напоминания привычки, «08:00», по порядку и без повторов. undefined — это не время или их слишком много. */
export function readRemindTimes(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const times = [...new Set(value)];
  const valid = times.every(
    (time) => typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time),
  );
  return valid && times.length <= MAX_TIMES_A_DAY ? times.toSorted() : undefined;
}

/** «18:30» или null. Секунды сервер не хранит. */
export function readTime(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new RuleError(t("Неверное время"), 400);
  }
  return value;
}

function step(day: string, repeat: Repeat): string {
  if (repeat === "daily") return addDays(day, 1);
  if (repeat === "weekly") return addDays(day, 7);
  if (repeat === "weekdays") {
    let next = addDays(day, 1);
    while (isWeekend(next)) next = addDays(next, 1);
    return next;
  }
  // Месяц вперёд, 31-е в коротком месяце становится последним днём.
  const [year, month, date] = day.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date, last))).toISOString().slice(0, 10);
}

/** Следующий раз после сделанного: от срока дела, но не раньше завтрашнего дня. */
export function nextRepeat(day: string, repeat: Repeat, today: string): string {
  let next = step(day, repeat);
  while (next <= today) next = step(next, repeat);
  return next;
}

/** Поле из запроса. remind — одно напоминание от страницы, открытой до обновления. undefined — не менять. */
function askedReminds<T>(
  body: Record<string, unknown>,
  read: (value: unknown) => T[] | undefined,
): T[] | undefined {
  const asked = body.reminds ?? (body.remind === null ? [] : body.remind);
  if (asked === undefined) return undefined;
  const reminds = read(Array.isArray(asked) ? asked : [asked]);
  if (!reminds) throw new RuleError(t("Неверный запрос"), 400);
  return reminds;
}

/** Напоминания задачи из запроса. */
export const remindsOf = (body: Record<string, unknown>) => askedReminds(body, readReminds);

/** Напоминания привычки из запроса. */
export const remindTimesOf = (body: Record<string, unknown>) => askedReminds(body, readRemindTimes);
