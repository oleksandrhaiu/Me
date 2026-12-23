import { isDue, timesOf, weekdayOf, type Period, type Schedule } from "./habit-days";
import { weekStart } from "./progress";
import { addDays } from "./time";

/** Пропусков на привычку в месяц: больше — и стрик ничего не значит. */
export const SKIPS_PER_MONTH = 2;

/** Сколько ещё дней можно пропустить в месяце этого дня. Сам день не считается. */
export const skipsLeft = (skips: string[], day: string): number =>
  SKIPS_PER_MONTH - skips.filter((item) => item !== day && item.startsWith(day.slice(0, 7))).length;

/** То, что нужно знать о привычке, чтобы понять, ждём ли её сегодня. */
type Planned = Period & {
  weekdays: Schedule;
  done: boolean;
  /** Шесть прошлых дней, от давнего к вчера. */
  past: boolean[];
  skips?: string[];
};

/** Сколько раз отмечена на этой неделе вместе с сегодняшним днём. */
export const weekCount = ({ past, done }: Pick<Planned, "past" | "done">, today: string): number =>
  past.slice(past.length - weekdayOf(today) + 1).filter(Boolean).length + Number(done);

/** Прибавит ли сегодняшняя отметка стрик: у «раз в неделю» — только та, что закрывает неделю. */
export const closesRun = (habit: Pick<Planned, "weekdays" | "past">, today: string): boolean => {
  const times = timesOf(habit.weekdays);
  return times === null || weekCount({ past: habit.past, done: true }, today) === times;
};

export const isSkipped = (habit: Planned, day: string): boolean =>
  Boolean(habit.skips?.includes(day));

/** Ждёт ли привычку именно этот день. «Раз в неделю» не ждёт ни один: она не портит ни кольцо, ни бонус. */
export const isAwaited = (habit: Planned, day: string): boolean =>
  isDue(habit, day) && timesOf(habit.weekdays) === null && !isSkipped(habit, day);

/** Сегодня от привычки ничего не нужно: выходной, пропуск или неделя уже набрана. */
export function isIdle(habit: Planned, today: string): boolean {
  const times = timesOf(habit.weekdays);
  return (
    !isDue(habit, today) ||
    isSkipped(habit, today) ||
    (times !== null && !habit.done && weekCount(habit, today) >= times)
  );
}

/** Отложить уже нельзя: день её, или до конца недели осталось столько же дней, сколько раз. */
export function isPressing(habit: Planned, today: string): boolean {
  if (habit.done || isIdle(habit, today)) return false;
  const times = timesOf(habit.weekdays);
  return times === null || times - weekCount(habit, today) > 7 - weekdayOf(today);
}

/** Неделя «раз в неделю»: сколько отмечено, сколько нужно и сколько дней прощено. */
export interface Week {
  count: number;
  times: number;
  /**
   * Больничный, поблажка, пропуск и дни до начала или после срока. Каждый снижает нужное на один раз:
   * неделя из-за него не сгорит, но и не засчитается.
   */
  free: number;
}

const isMissed = ({ count, times, free }: Week) => count + free < times;

/** Чем закончился день для недельного стрика. Сгорает он только в воскресенье. */
export function weekResult(week: Week, done: boolean, day: string): "done" | "missed" | "frozen" {
  if (done && week.count === week.times) return "done";
  return weekdayOf(day) === 7 && isMissed(week) ? "missed" : "frozen";
}

/** Неделя с понедельника monday, какой она видна к концу дня until. */
export function weekOf(
  monday: string,
  until: string,
  times: number,
  done: ReadonlySet<string>,
  forgiven: ReadonlySet<string>,
  { starts, ends }: Period,
): Week {
  const week = { count: 0, times, free: 0 };
  for (let index = 0; index < 7; index += 1) {
    const day = addDays(monday, index);
    if (done.has(day) && day <= until) week.count += 1;
    else if (forgiven.has(day) || (starts && day < starts) || (ends && day > ends)) week.free += 1;
  }
  return week;
}

/**
 * Недель подряд к концу дня until (run) и самая длинная серия (best). Незаконченная неделя серию не рвёт.
 */
export function weekRuns(
  days: Iterable<string>,
  until: string,
  times: number,
  forgiven: ReadonlySet<string>,
  period: Period,
): { run: number; best: number } {
  const done = new Set(days);
  const first = [...done].toSorted()[0];
  let run = 0;
  let best = 0;
  if (!first) return { run, best };
  for (let monday = weekStart(first); monday <= until; monday = addDays(monday, 7)) {
    const week = weekOf(monday, until, times, done, forgiven, period);
    if (week.count >= times) run += 1;
    else if (addDays(monday, 6) <= until && isMissed(week)) run = 0;
    best = Math.max(best, run);
  }
  return { run, best };
}
