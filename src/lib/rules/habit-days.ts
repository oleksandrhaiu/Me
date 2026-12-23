import { weekStart } from "./progress";

/** Дни недели привычки: 1 — понедельник … 7 — воскресенье. null — каждый день. */
export type Weekdays = number[] | null;
/** Недели по кругу: у каждой свои дни. start — понедельник первой из них. */
export interface WeeksCycle {
  weeks: number[][];
  start: string;
}
/** Раз в несколько дней, считая от start. */
export interface EveryDays {
  every: number;
  start: string;
}
/** Сколько раз в неделю, дни любые. Стрик такой привычки считается неделями (rules/habit-week.ts). */
export interface TimesPerWeek {
  times: number;
}
export type Schedule = Weekdays | WeeksCycle | EveryDays | TimesPerWeek;

export const MAX_WEEKS = 4;
export const MAX_EVERY = 30;
export const MAX_TIMES = 6;

/** Сколько раз в неделю нужна привычка. null — у неё свои дни. */
export const timesOf = (schedule: Schedule): number | null =>
  schedule && "times" in schedule ? schedule.times : null;

const DAY_MS = 86_400_000;
/** Сколько дней от from до to. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** День недели даты, с понедельника: 1…7. */
export const weekdayOf = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Какая по счёту неделя круга идёт в этот день, с нуля. */
export const cycleWeek = ({ weeks, start }: WeeksCycle, day: string) =>
  wrap(Math.floor(daysBetween(weekStart(start), day) / 7), weeks.length);

/** Нужна ли привычка в этот день. «Раз в неделю» можно отметить в любой. */
export function isHabitDay(schedule: Schedule, day: string): boolean {
  if (schedule === null) return true;
  if (Array.isArray(schedule)) return schedule.includes(weekdayOf(day));
  if ("times" in schedule) return true;
  if ("every" in schedule) return wrap(daysBetween(schedule.start, day), schedule.every) === 0;
  return schedule.weeks[cycleWeek(schedule, day)].includes(weekdayOf(day));
}

/** С какого дня привычка действует и по какой включительно. Пусто — без границы. */
export interface Period {
  starts?: string | null;
  ends?: string | null;
}

/** Начало — не дальше года назад или вперёд, срок — не длиннее тысячи дней. */
export const MAX_START_DAYS = 365;
export const MAX_TERM = 1000;

/** До начала и после срока привычки нет: её не ждут ни стрик, ни бонус, ни напоминания. */
export const isDue = (habit: Period & { weekdays: Schedule }, day: string): boolean =>
  !(habit.starts && day < habit.starts) &&
  !(habit.ends && day > habit.ends) &&
  isHabitDay(habit.weekdays, day);

/**
 * С какого дня считать привычку: выбранное начало, а без него день, когда её завели. Отметили день
 * раньше, чем завели (first), — отсчёт идёт с него.
 */
export const sinceOf = (starts: string | null, created: string, first?: string): string =>
  starts ?? (first && first < created ? first : created);

/** Верны ли даты вместе: срок бывает только у привычки с началом и не раньше него. */
export const isPeriod = ({ starts, ends }: Period): boolean =>
  !ends || Boolean(starts && ends >= starts && daysBetween(starts, ends) < MAX_TERM);

export const isDay = (value: unknown): value is string =>
  typeof value === "string" &&
  /^20\d\d-\d\d-\d\d$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

function readDays(value: unknown): number[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const days = [...new Set(value)].toSorted((a, b) => a - b);
  return days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7) ? days : undefined;
}

/**
 * Расписание из запроса или базы в самом простом виде: все семь дней — null, одинаковые недели —
 * одна. undefined — запрос неверный: не то или ни одного дня.
 */
export function readSchedule(value: unknown): Schedule | undefined {
  if (value === null) return null;
  if (Array.isArray(value)) {
    const days = readDays(value);
    if (!days?.length) return undefined;
    return days.length === 7 ? null : days;
  }
  if (typeof value !== "object") return undefined;
  const { weeks, every, times, start } = value as Record<string, unknown>;
  if (times !== undefined) {
    if (!Number.isInteger(times) || (times as number) < 1 || (times as number) > 7)
      return undefined;
    return times === 7 ? null : { times: times as number };
  }
  if (!isDay(start)) return undefined;
  if (every !== undefined) {
    if (!Number.isInteger(every) || (every as number) < 1 || (every as number) > MAX_EVERY) {
      return undefined;
    }
    return every === 1 ? null : { every: every as number, start };
  }
  if (!Array.isArray(weeks) || weeks.length < 1 || weeks.length > MAX_WEEKS) return undefined;
  const read = weeks.map(readDays);
  if (!read.every((days) => days !== undefined) || read.every((days) => !days.length)) {
    return undefined;
  }
  if (read.every((days) => days.join() === read[0].join())) return readSchedule(read[0]);
  return { weeks: read, start: weekStart(start) };
}

/** Из строки базы: сложное расписание лежит отдельно, дни недели — в weekdays. */
export const scheduleOf = (row: { weekdays: number[] | null; schedule?: unknown }): Schedule =>
  (row.schedule ? readSchedule(row.schedule) : undefined) ?? row.weekdays;

/** Когда привычка нужна, из строки базы: расписание, начало и срок. */
export const dueOf = (row: {
  weekdays: number[] | null;
  schedule?: unknown;
  starts_on: string | null;
  ends_on: string | null;
}) => ({ weekdays: scheduleOf(row), starts: row.starts_on, ends: row.ends_on });
