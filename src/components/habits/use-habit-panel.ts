"use client";

import { useToday } from "@/components/today/today-provider";

/** Кроме карточки привычки, та же панель показывает новую привычку и настройку всех. */
export const NEW_HABIT = "new";
export const HABIT_SETTINGS = "settings";

/** Открыта ли панель привычек. Удалённая привычка ещё может числиться открытой, но карточки уже нет. */
export function useHabitPanel(): boolean {
  const { state, habitId } = useToday();
  return (
    habitId === NEW_HABIT ||
    habitId === HABIT_SETTINGS ||
    state.habits.some(({ id }) => id === habitId)
  );
}
