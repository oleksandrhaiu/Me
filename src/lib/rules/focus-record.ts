import { t } from "@/lib/i18n";
import { RuleError } from "./error";
import { MAX_FOCUS_MINUTES } from "./focus";
import { addDays, zonedInstant } from "./time";

/** Дописать забытое можно за последние дни: очков это не даёт. */
export const RECORD_DAYS = 7;

export function readMinutes(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > MAX_FOCUS_MINUTES) {
    throw new RuleError(t("Время — от 1 минуты до 3 часов"), 422);
  }
  return value as number;
}

/**
 * Начало записи по времени на часах. Время до закрытия дня — это уже ночь следующей
 * даты. Записать можно только то, что сегодня уже закончилось.
 */
export function recordStart(
  time: unknown,
  minutes: number,
  {
    dayDate,
    closeTime,
    timeZone,
    now,
  }: { dayDate: string; closeTime: string; timeZone: string; now: Date },
): Date {
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new RuleError(t("Укажи время начала"), 422);
  }
  const date = `${time}:00` < closeTime ? addDays(dayDate, 1) : dayDate;
  const start = zonedInstant(date, `${time}:00`, timeZone);
  if (start.getTime() + minutes * 60_000 > now.getTime()) {
    throw new RuleError(t("Это время ещё не прошло"), 422);
  }
  return start;
}

/** Время таймера измерено, поэтому его можно только уменьшить. */
export function trimSeconds(seconds: number, minutes: number): number {
  if (minutes === Math.floor(seconds / 60)) return seconds;
  if (minutes * 60 > seconds) throw new RuleError(t("Время таймера можно только уменьшить"), 422);
  return minutes * 60;
}
