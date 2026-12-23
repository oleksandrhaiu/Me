import "server-only";
import { closeDay, type Streak } from "@/lib/rules/day-close";
import { timesOf, weekdayOf } from "@/lib/rules/habit-days";
import { weekCount, weekOf } from "@/lib/rules/habit-week";
import { addDays } from "@/lib/rules/time";
import type { TodayContext } from "./context";
import { finishFocus } from "./focus";
import { loadDay } from "./day";
import { forgivenDays } from "./habits";

/** Подводит итог прошедшего дня. Повторный вызов для закрытого дня ничего не меняет. */
export async function closePastDay(context: TodayContext) {
  const { db, userId, dayDate, closesAt, now, settings } = context;
  await finishFocus(context, closesAt);
  const { gate, tasks, habits, streaks, weekendBank } = await loadDay(context, closesAt);

  // Недельный стрик судим в воскресенье: тогда и нужны больничный с поблажками за всю неделю.
  const weekly = habits.some((habit) => timesOf(habit.weekdays) !== null);
  const monday = addDays(dayDate, 1 - weekdayOf(dayDate));
  const forgiven =
    weekly && weekdayOf(dayDate) === 7 ? await forgivenDays(context, monday, dayDate) : [];

  const { day, ...result } = closeDay({
    dayDate,
    gate,
    slots: {
      total: tasks.length,
      done: tasks.filter((task) => task.status === "done").length,
    },
    habits: habits.map((habit) => {
      const times = timesOf(habit.weekdays);
      if (times === null) return habit;
      const period = { starts: habit.since, ends: habit.ends };
      const marks = new Set(habit.done ? [dayDate] : []);
      habit.past.forEach((done, index) => done && marks.add(addDays(dayDate, index - 6)));
      const free = new Set([...forgiven, ...habit.skips]);
      const { free: excused } = weekOf(monday, dayDate, times, marks, free, period);
      return { ...habit, week: { count: weekCount(habit, dayDate), times, free: excused } };
    }),
    streaks: streaks as Streak[],
    bank: { minutes: weekendBank.balance_minutes, resetDay: weekendBank.reset_day },
    habitBonusMinutes: settings.habit_bonus_minutes,
  });

  const { error } = await db.rpc("close_day", {
    p_user_id: userId,
    p_day_date: dayDate,
    p_day: day,
    p_streaks: result.streaks.map((streak) => ({ ...streak })),
    p_bank_minutes: result.bank.minutes,
    // Сгенерированные типы не знают, что параметр функции может быть null.
    p_bank_reset_day: result.bank.resetDay as string,
    p_now: now.toISOString(),
  });
  if (error) throw error;
}
