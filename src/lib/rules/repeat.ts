import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { addDays, isWeekend } from "./time";

export const REPEATS = ["daily", "weekdays", "weekly", "monthly"] as const;
export type Repeat = (typeof REPEATS)[number];

/** За сколько минут до срока напомнить. 0 — в само время. */
export const REMINDS = [0, 5, 15, 30, 60, 1440] as const;
export type Remind = (typeof REMINDS)[number];

export const isRepeat = (value: unknown): value is Repeat => REPEATS.includes(value as Repeat);
export const isRemind = (value: unknown): value is Remind => REMINDS.includes(value as Remind);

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
