import { daysInRow, weekStart } from "./progress";
import { addDays } from "./time";

/** Полгода квадратиками, как на GitHub. */
export const ACTIVITY_WEEKS = 26;

/** null — человек это скрыл. */
export interface Activity {
  /** Дней подряд, когда сделана хоть одна задача. */
  tasks: number | null;
  /** Дней подряд, когда отмечена хоть одна привычка. */
  habits: number | null;
  /** Выполнение всех привычек за 30 дней, в процентах. null — ещё и когда привычек нет. */
  rate: number | null;
  /** Понедельник первой недели. */
  start: string;
  /** Сколько сделано по дням, от 0 до 4. Точных чисел друзьям не говорим. */
  levels: number[] | null;
  /** Что-то сделал сегодня: аватарка горит. */
  active: boolean;
}

/** Насколько ярок квадратик: одно дело, два-три, четыре-шесть, семь и больше. */
export const levelOf = (count: number) =>
  count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;

/**
 * Дни сделанных задач и отметок привычек, с повторами: сколько раз день встретился, столько и сделано.
 * null вместо дней — человек их скрыл: в квадратики они тоже не входят.
 */
export function activityOf(
  tasks: string[] | null,
  habits: string[] | null,
  today: string,
  { rate = null, squares = true }: { rate?: number | null; squares?: boolean } = {},
): Activity {
  const start = addDays(weekStart(today), -7 * (ACTIVITY_WEEKS - 1));
  const counts = new Map<string, number>();
  for (const day of [...(tasks ?? []), ...(habits ?? [])]) {
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const levels: number[] = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    levels.push(levelOf(counts.get(day) ?? 0));
  }
  return {
    tasks: tasks && daysInRow(tasks, today),
    habits: habits && daysInRow(habits, today),
    rate: habits && rate,
    start,
    levels: squares && (tasks || habits) ? levels : null,
    active: counts.has(today),
  };
}
