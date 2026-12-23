"use client";

import { useToday } from "@/components/today/today-provider";
import { isDue, timesOf } from "@/lib/rules/habit-days";
import { isIdle, isSkipped, skipsLeft } from "@/lib/rules/habit-week";
import { withHabitSkip } from "@/lib/rules/optimistic";
import type { TodayHabit } from "@/lib/today/types";

/** Пропуск сегодняшнего дня: можно ли, сколько осталось в этом месяце и само действие. */
export function useHabitSkip() {
  const { state, act } = useToday();
  const today = state.dayDate;
  return {
    /** Предлагать нечего, если уже отмечена, сегодня выходной или неделя набрана. */
    offered: (habit: TodayHabit) =>
      !habit.done &&
      isDue(habit, today) &&
      (isSkipped(habit, today) || timesOf(habit.weekdays) === null || !isIdle(habit, today)),
    skipped: (habit: TodayHabit) => isSkipped(habit, today),
    left: (habit: TodayHabit) => skipsLeft(habit.skips ?? [], today),
    toggle(habit: TodayHabit) {
      const skipped = !isSkipped(habit, today);
      act("POST", `/api/habits/${habit.id}/skip`, { skipped }, withHabitSkip(habit.id, skipped));
    },
  };
}
