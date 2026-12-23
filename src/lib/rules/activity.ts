import { daysInRow, weekStart } from "./progress";
import { addDays } from "./time";

/** Полгода квадратиками, как на GitHub. */
export const ACTIVITY_WEEKS = 26;

export interface Activity {
  /** Дней подряд, когда сделана хоть одна задача. */
  tasks: number;
  /** Дней подряд, когда отмечена хоть одна привычка. */
  habits: number;
  /** Понедельник первой недели. */
  start: string;
  /** Сколько сделано по дням, от 0 до 4. Точных чисел друзьям не говорим. */
  levels: number[];
  /** Что-то сделал сегодня: аватарка горит. */
  active: boolean;
}

/** Насколько ярок квадратик: одно дело, два-три, четыре-шесть, семь и больше. */
export const levelOf = (count: number) =>
  count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 6 ? 3 : 4;

/** Дни сделанных задач и отметок привычек, с повторами: сколько раз день встретился, столько и сделано. */
export function activityOf(tasks: string[], habits: string[], today: string): Activity {
  const start = addDays(weekStart(today), -7 * (ACTIVITY_WEEKS - 1));
  const counts = new Map<string, number>();
  for (const day of [...tasks, ...habits]) counts.set(day, (counts.get(day) ?? 0) + 1);
  const levels: number[] = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    levels.push(levelOf(counts.get(day) ?? 0));
  }
  return {
    tasks: daysInRow(tasks, today),
    habits: daysInRow(habits, today),
    start,
    levels,
    active: levels.at(-1)! > 0,
  };
}
