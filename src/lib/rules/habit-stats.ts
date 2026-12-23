import { addDays } from "./time";
import { isDue, type Period, type Schedule } from "./habit-days";
import { weekStart } from "./progress";

/** Сколько дней берём для «силы» привычки. */
export const STRENGTH_DAYS = 30;
/** Недель в календаре отметок. */
export const CALENDAR_WEEKS = 18;

export interface HabitStats {
  total: number;
  /** Доля отмеченных дней за последние 30 дней, но не раньше появления привычки: 0…1. */
  strength: number;
  /** Самая длинная серия подряд по отметкам. Выходные привычки серию не рвут. */
  bestRun: number;
  /** Сколько раз отмечено по дням недели, с понедельника. */
  weekdays: number[];
  /** Недели календаря, с понедельника: день и отмечен ли он. null — до появления или впереди. */
  weeks: { day: string; done: boolean | null }[][];
}

export interface HabitDays extends Period {
  days: string[];
  since: string;
  schedule: Schedule;
}

/** Сколько дней из последних 30 привычка была нужна и сколько из них отмечена. */
function recent({ days, since, schedule, starts, ends }: HabitDays, today: string) {
  const done = new Set(days);
  const start = [since, addDays(today, 1 - STRENGTH_DAYS)].toSorted().at(-1)!;
  let span = 0;
  let hits = 0;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    if (!isDue({ weekdays: schedule, starts, ends }, day) && !done.has(day)) continue;
    span += 1;
    if (done.has(day)) hits += 1;
  }
  return { span, hits };
}

/** Выполнение всех привычек за 30 дней, в процентах. null — считать пока нечего. */
export function habitsRate(habits: HabitDays[], today: string): number | null {
  const all = habits.map((habit) => recent(habit, today));
  const span = all.reduce((sum, item) => sum + item.span, 0);
  return span ? Math.round((all.reduce((sum, { hits }) => sum + hits, 0) / span) * 100) : null;
}

/**
 * Статистика привычки по дням отметок. today — текущий день, since — день, когда её завели,
 * weekdays — её расписание, period — начало и срок: в остальные дни она не нужна.
 */
export function habitStats(
  days: string[],
  today: string,
  since: string,
  weekdays: Schedule = null,
  period: Period = {},
): HabitStats {
  const done = new Set(days);
  const sorted = [...done].toSorted();
  const needed = (day: string) => isDue({ ...period, weekdays }, day);

  let bestRun = 0;
  let run = 0;
  sorted.forEach((day, index) => {
    // Между отметками не было нужных дней — серия продолжается.
    let gap = false;
    if (index > 0) {
      for (let at = addDays(sorted[index - 1], 1); at < day && !gap; at = addDays(at, 1)) {
        gap = needed(at);
      }
    }
    run = index > 0 && !gap ? run + 1 : 1;
    bestRun = Math.max(bestRun, run);
  });

  // Срок вышел — сила остаётся такой, какой была в его последний день.
  const last = period.ends && period.ends < today ? period.ends : today;
  const { span, hits } = recent({ days, since, schedule: weekdays, ...period }, last);

  const byWeekday = [0, 0, 0, 0, 0, 0, 0];
  for (const day of done) byWeekday[(new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7] += 1;

  const first = addDays(weekStart(today), -7 * (CALENDAR_WEEKS - 1));
  const weeks = Array.from({ length: CALENDAR_WEEKS }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = addDays(first, week * 7 + weekday);
      const empty = day > today || ((day < since || !needed(day)) && !done.has(day));
      return { day, done: empty ? null : done.has(day) };
    }),
  );

  return {
    total: done.size,
    strength: span ? hits / span : 0,
    bestRun,
    weekdays: byWeekday,
    weeks,
  };
}

/**
 * Сколько отметок подряд к концу дня until: выходные привычки и больничный (frozen) серию не рвут.
 * Нужно, когда поправили отметку прошлого дня: закрытые дни стрик уже посчитали.
 */
export function runUntil(
  days: string[],
  until: string,
  schedule: Schedule,
  frozen: ReadonlySet<string>,
  period: Period = {},
): number {
  const done = new Set(days);
  const first = days.toSorted()[0];
  let run = 0;
  for (let day = until; first && day >= first; day = addDays(day, -1)) {
    if (done.has(day)) run += 1;
    else if (isDue({ ...period, weekdays: schedule }, day) && !frozen.has(day)) break;
  }
  return run;
}
