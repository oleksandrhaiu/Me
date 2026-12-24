import "server-only";
import type { DayMode, GateInput, GraceTarget } from "@/lib/rules/gate";
import { dueOf, isDue, scheduleOf, sinceOf, timesOf } from "@/lib/rules/habit-days";
import { isAwaited } from "@/lib/rules/habit-week";
import { takeEmoji } from "@/lib/rules/emoji";
import { isPart } from "@/lib/rules/habit-part";
import { readListColor } from "@/lib/rules/list-color";
import { focusSeconds } from "@/lib/rules/focus";
import { countPoints, type Difficulty } from "@/lib/rules/points";
import { sleepStatus } from "@/lib/rules/sleep";
import { addDays, dayDateAt, isWeekend, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";

/** Данные одного дня в том виде, в котором их ждут правила. Статусы считаются на момент at. */
export async function loadDay(context: TodayContext, at: Date) {
  const { db, userId, dayDate, timeZone, settings } = context;
  const ofUser = { user_id: userId };
  const ofDay = { ...ofUser, day_date: dayDate };

  const [
    logsResult,
    tasksResult,
    bankResult,
    habitsResult,
    habitLogsResult,
    dayResult,
    graceResult,
    emergencyResult,
    streaksResult,
    weekendBankResult,
    focusResult,
    amountsResult,
    skipsResult,
  ] = await Promise.all([
    db
      .from("sleep_logs")
      .select()
      .match(ofUser)
      .in("day_date", [dayDate, addDays(dayDate, 1)]),
    db.from("focus_tasks").select().match(ofDay).order("created_at").order("id"),
    db.from("game_bank").select("used_minutes").match(ofDay),
    db
      .from("habits")
      .select()
      .match({ ...ofUser, active: true })
      .lt("created_at", context.closesAt.toISOString())
      .order("sort_order")
      .order("created_at"),
    // Неделя отметок: сегодня и шесть дней до него.
    db
      .from("habit_logs")
      .select("habit_id, day_date")
      .match(ofUser)
      .gte("day_date", addDays(dayDate, -6))
      .lte("day_date", dayDate),
    db.from("days").select("mode").match(ofDay).maybeSingle(),
    db.from("grace_days").select("used_for").match(ofDay).maybeSingle(),
    db.from("emergency_unlocks").select("granted_minutes").match(ofDay).maybeSingle(),
    db.from("streaks").select("kind, habit_id, current, best, last_day").match(ofUser),
    db.from("weekend_bank").select().match(ofUser).single(),
    db
      .from("focus_sessions")
      .select("*, focus_tasks(title, difficulty)")
      .match(ofDay)
      .order("started_at"),
    db.from("habit_amounts").select("habit_id, amount").match(ofDay),
    db
      .from("habit_skips")
      .select("habit_id, day_date")
      .match(ofUser)
      .gte("day_date", addDays(dayDate, -365))
      .lte("day_date", dayDate)
      .order("day_date"),
  ]);
  if (weekendBankResult.error) throw weekendBankResult.error;

  const logs = unwrap(logsResult) ?? [];
  const tasks = unwrap(tasksResult) ?? [];
  const habitLogs = unwrap(habitLogsResult) ?? [];
  const marked = new Set(habitLogs.map((log) => `${log.habit_id}/${log.day_date}`));
  const doneHabits = new Set(
    habitLogs.filter((log) => log.day_date === dayDate).map((log) => log.habit_id),
  );
  const amounts = new Map((unwrap(amountsResult) ?? []).map((row) => [row.habit_id, row.amount]));
  const skips = unwrap(skipsResult) ?? [];
  const week = [6, 5, 4, 3, 2, 1].map((back) => addDays(dayDate, -back));
  const log = logs.find((item) => item.day_date === dayDate);
  const mode: DayMode =
    unwrap(dayResult)?.mode === "sick" ? "sick" : isWeekend(dayDate) ? "weekend" : "normal";

  const habits = (unwrap(habitsResult) ?? []).map((habit) => {
    const done = doneHabits.has(habit.id);
    const skipped = skips.filter((row) => row.habit_id === habit.id).map((row) => row.day_date);
    // В старых названиях смайлик мог остаться внутри текста: показываем его на своём месте.
    const look = takeEmoji(habit.name);
    const plan = { ...dueOf(habit), done, past: [], skips: skipped };
    return {
      id: habit.id,
      name: look.name.trim() || habit.name,
      emoji: habit.emoji ?? (look.name.trim() ? look.emoji : null),
      color: readListColor(habit.color),
      part: isPart(habit.part) ? habit.part : null,
      goal: habit.goal,
      unit: habit.unit,
      step: habit.step,
      amount: habit.goal
        ? (amounts.get(habit.id) ?? (doneHabits.has(habit.id) ? habit.goal : 0))
        : undefined,
      bonusEligible: habit.bonus_eligible,
      done,
      weekdays: scheduleOf(habit),
      reminds: (habit.remind_times ?? []).map((time) => time.slice(0, 5)),
      link: habit.link,
      starts: habit.starts_on,
      ends: habit.ends_on,
      since: sinceOf(
        habit.starts_on,
        dayDateAt(
          new Date(habit.restarted_at ?? habit.created_at),
          timeZone,
          zonedClock(context.closesAt, timeZone),
        ),
      ),
      past: week.map((day) => marked.has(`${habit.id}/${day}`)),
      skips: skipped,
      // В свой выходной, до начала и после срока привычку не отмечают.
      rest: !isDue(plan, dayDate),
      // Этих дней стрик ждёт, и бонус банка их не требует. «Раз в неделю» считается, только когда сделана.
      scheduled: isAwaited(plan, dayDate) || (done && timesOf(plan.weekdays) !== null),
    };
  });
  const sessions = (unwrap(focusResult) ?? []).map((session) => {
    const timer = {
      plannedMinutes: session.planned_minutes,
      resumedAt: session.resumed_at,
      activeSeconds: session.active_seconds,
    };
    return {
      ...timer,
      id: session.id,
      taskId: session.task_id,
      title: session.title,
      taskTitle: session.focus_tasks?.title ?? null,
      startedAt: session.started_at,
      manual: session.manual,
      difficulty: (session.focus_tasks?.difficulty ?? null) as Difficulty | null,
      distractions: session.distractions,
      ended: session.ended_at !== null,
      seconds: focusSeconds(timer, at.getTime()),
    };
  });
  // Очки и минимум для игр даёт только время, которое измерил сервер.
  const focus = sessions.filter((session) => !session.manual);
  const points = countPoints(
    tasks.map((task) => ({
      id: task.id,
      difficulty: task.difficulty as Difficulty,
      done: task.status === "done",
    })),
    focus,
    habits.filter((habit) => habit.done).length,
  );

  const gate: Omit<GateInput, "inSession" | "weekendBankMinutes"> = {
    mode,
    grace: (unwrap(graceResult)?.used_for ?? null) as GraceTarget | null,
    sleep: sleepStatus(dayDate, log, settings, timeZone, at),
    points,
    usedMinutes: (unwrap(bankResult) ?? []).reduce((sum, bank) => sum + bank.used_minutes, 0),
    emergencyMinutes: unwrap(emergencyResult)?.granted_minutes ?? null,
    settings,
  };

  return {
    gate,
    log,
    logs,
    tasks,
    focus,
    sessions,
    points,
    habits,
    streaks: unwrap(streaksResult) ?? [],
    weekendBank: weekendBankResult.data,
  };
}
