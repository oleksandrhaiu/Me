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
export type Schedule = Weekdays | WeeksCycle | EveryDays;

export const MAX_WEEKS = 4;
export const MAX_EVERY = 30;

const DAY_MS = 86_400_000;
const between = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
const wrap = (value: number, size: number) => ((value % size) + size) % size;

/** День недели даты, с понедельника: 1…7. */
export const weekdayOf = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Какая по счёту неделя круга идёт в этот день, с нуля. */
export const cycleWeek = ({ weeks, start }: WeeksCycle, day: string) =>
  wrap(Math.floor(between(weekStart(start), day) / 7), weeks.length);

/** Нужна ли привычка в этот день. */
export function isHabitDay(schedule: Schedule, day: string): boolean {
  if (schedule === null) return true;
  if (Array.isArray(schedule)) return schedule.includes(weekdayOf(day));
  if ("every" in schedule) return wrap(between(schedule.start, day), schedule.every) === 0;
  return schedule.weeks[cycleWeek(schedule, day)].includes(weekdayOf(day));
}

const isDay = (value: unknown): value is string =>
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
  const { weeks, every, start } = value as Record<string, unknown>;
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
