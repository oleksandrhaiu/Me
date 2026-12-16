import "server-only";
import { closeDay, type Streak } from "@/lib/rules/day-close";
import type { TodayContext } from "./context";
import { finishFocus } from "./focus";
import { loadDay } from "./day";

/** Подводит итог прошедшего дня. Повторный вызов для закрытого дня ничего не меняет. */
export async function closePastDay(context: TodayContext) {
  const { db, userId, dayDate, closesAt, now, settings } = context;
  await finishFocus(context, closesAt);
  const { gate, tasks, habits, streaks, weekendBank } = await loadDay(context, closesAt);

  const { day, ...result } = closeDay({
    dayDate,
    gate,
    slots: {
      total: tasks.length,
      done: tasks.filter((task) => task.status === "done").length,
    },
    habits,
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
