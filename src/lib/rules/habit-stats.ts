import { addDays } from "./time";
import { weekStart } from "./progress";

/** Сколько дней берём для «силы» привычки. */
export const STRENGTH_DAYS = 30;
/** Недель в календаре отметок. */
export const CALENDAR_WEEKS = 18;

export interface HabitStats {
  total: number;
  /** Доля отмеченных дней за последние 30 дней, но не раньше появления привычки: 0…1. */
  strength: number;
  /** Самая длинная серия подряд по отметкам. */
  bestRun: number;
  /** Сколько раз отмечено по дням недели, с понедельника. */
  weekdays: number[];
  /** Недели календаря, с понедельника: день и отмечен ли он. null — до появления или впереди. */
  weeks: { day: string; done: boolean | null }[][];
}

/** Статистика привычки по дням отметок. today — текущий день, since — день, когда её завели. */
export function habitStats(days: string[], today: string, since: string): HabitStats {
  const done = new Set(days);
  const sorted = [...done].toSorted();

  let bestRun = 0;
  let run = 0;
  sorted.forEach((day, index) => {
    run = index > 0 && addDays(sorted[index - 1], 1) === day ? run + 1 : 1;
    bestRun = Math.max(bestRun, run);
  });

  const start = [since, addDays(today, 1 - STRENGTH_DAYS)].toSorted().at(-1)!;
  let span = 0;
  let hits = 0;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    span += 1;
    if (done.has(day)) hits += 1;
  }

  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  for (const day of done) weekdays[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7] += 1;

  const first = addDays(weekStart(today), -7 * (CALENDAR_WEEKS - 1));
  const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = addDays(first, week * 7 + weekday);
      return { day, done: day > today || (day < since && !done.has(day)) ? null : done.has(day) };
    }),
  );

  return { total: done.size, strength: span ? hits / span : 0, bestRun, weekdays, weeks };
}
