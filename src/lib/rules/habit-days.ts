/** Дни недели привычки: 1 — понедельник … 7 — воскресенье. null — каждый день. */
export type Weekdays = number[] | null;

/** День недели даты, с понедельника: 1…7. */
export const weekdayOf = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Нужна ли привычка в этот день. */
export const isHabitDay = (weekdays: Weekdays, day: string) =>
  weekdays === null || weekdays.includes(weekdayOf(day));

/**
 * Дни из запроса: по порядку и без повторов, все семь — это каждый день (null).
 * undefined — запрос неверный: не список или ни одного дня.
 */
export function readWeekdays(value: unknown): Weekdays | undefined {
  if (value === null) return null;
  if (!Array.isArray(value)) return undefined;
  const days = [...new Set(value)].toSorted((a, b) => a - b);
  if (days.length === 0 || !days.every((day) => Number.isInteger(day) && day >= 1 && day <= 7)) {
    return undefined;
  }
  return days.length === 7 ? null : days;
}
