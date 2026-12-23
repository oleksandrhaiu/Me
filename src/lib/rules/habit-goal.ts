import type { Schedule } from "./habit-days";
import { closesRun } from "./habit-week";

/** Цель числом. goal null — обычная отметка «сделано». */
export interface Goal {
  goal?: number | null;
  /** «стаканов», «страниц». */
  unit?: string | null;
  /** Сколько прибавляет одно нажатие. */
  step?: number;
}

export const MAX_GOAL = 100_000;
export const MAX_AMOUNT = 1_000_000;
export const MAX_UNIT = 20;

type Progress = Goal & { done: boolean; amount?: number };

/** Сколько набрано. Отмечена целиком, а числа нет — значит, вся цель. */
export const amountOf = ({ goal, done, amount }: Progress): number =>
  amount ?? (goal && done ? goal : 0);

/** Нажатие прибавляет шаг, но не больше цели. По набранной снимает последний шаг: промах легко вернуть. */
export function tapAmount(habit: Progress): number {
  const { goal, step = 1, done } = habit;
  if (!goal) return 0;
  return done ? Math.max(0, goal - step) : Math.min(goal, amountOf(habit) + step);
}

/** Что отправить по нажатию: у цели — итоговое число, а не «плюс один»: повтор запроса ничего не удвоит. */
export const tapBody = (habit: Progress): { amount: number } | { done: boolean } =>
  habit.goal ? { amount: tapAmount(habit) } : { done: !habit.done };

/** Новое состояние привычки после отметки: числом или целиком. Засчитана — когда набрана вся цель. */
export function marked<
  T extends Progress & {
    streak: number;
    weekdays: Schedule;
    past: boolean[];
    skips?: string[];
  },
>(habit: T, { done, amount }: { done?: boolean; amount?: number }, today: string): T {
  const { goal } = habit;
  if (goal && amount === undefined && done !== undefined) amount = done ? goal : 0;
  const now = goal && amount !== undefined ? amount >= goal : (done ?? habit.done);
  const some = amount !== undefined ? amount > 0 : done;
  return {
    ...habit,
    // Начал делать — значит, не пропускаешь.
    ...(some && habit.skips && { skips: habit.skips.filter((day) => day !== today) }),
    ...(goal && amount !== undefined && { amount }),
    done: now,
    streak: habit.streak + (closesRun(habit, today) ? Number(now) - Number(habit.done) : 0),
  };
}

const isWhole = (value: unknown, min: number, max: number): value is number =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

export const isGoal = (value: unknown): value is number => isWhole(value, 1, MAX_GOAL);
export const isAmount = (value: unknown): value is number => isWhole(value, 0, MAX_AMOUNT);
