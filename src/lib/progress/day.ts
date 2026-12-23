import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import type { Difficulty } from "@/lib/rules/points";
import { toNight } from "@/lib/rules/schedule";
import { fallAsleep, readPlan } from "@/lib/rules/sleep-plan";
import { addDays, dayClosesAt, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "@/lib/today/context";
import { toRecords } from "@/lib/today/focus-extras";
import type { DayDetails } from "./types";

/** День не позже сегодняшнего. */
export function readDay(value: unknown, today: string): string {
  const valid =
    typeof value === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    addDays(value, 0) === value;
  if (!valid || value > today) throw new RuleError(t("Такого дня ещё нет"), 400);
  return value;
}

/** Что было в этот день: сон, дела, фокус, привычки и игры. */
export async function getDay(context: TodayContext, day: string): Promise<DayDetails> {
  const { db, userId, timeZone, closesAt } = context;
  const key = { user_id: userId, day_date: day };
  const [dayResult, sleepResult, focusResult, tasksResult, habitsResult, gamesResult] =
    await Promise.all([
      db.from("days").select("mode, sleep_status, points, closed_at").match(key).maybeSingle(),
      db
        .from("sleep_logs")
        .select("day_date, bedtime_at, wake_at, duration_minutes")
        .match(key)
        .maybeSingle(),
      db
        .from("focus_sessions")
        .select("*, focus_tasks(title)")
        .match(key)
        .not("ended_at", "is", null)
        .order("started_at"),
      db
        .from("focus_tasks")
        .select("id, title, difficulty")
        .match({ ...key, status: "done" })
        .order("created_at"),
      db.from("habit_logs").select("habits(id, name, emoji)").match(key),
      db
        .from("game_sessions")
        .select("started_at, ended_at, game, game_bank!inner(day_date)")
        .eq("user_id", userId)
        .eq("game_bank.day_date", day)
        .not("ended_at", "is", null)
        .order("started_at"),
    ]);
  const closed = unwrap(dayResult);
  const log = unwrap(sleepResult);
  const records = toRecords(
    (unwrap(focusResult) ?? []).map((row) => ({
      id: row.id,
      taskId: row.task_id,
      title: row.title,
      taskTitle: row.focus_tasks?.title ?? null,
      startedAt: row.started_at,
      seconds: row.active_seconds,
      manual: row.manual,
      ended: true,
    })),
  );

  return {
    day,
    startsAt: dayClosesAt(addDays(day, -1), timeZone, zonedClock(closesAt, timeZone)).toISOString(),
    points: closed?.closed_at ? closed.points : null,
    rest: closed?.mode === "sick" || closed?.mode === "grace",
    sleep: log && toNight(log, timeZone, fallAsleep(readPlan(context.settings.sleep_plan).answers)),
    records,
    tasks: (unwrap(tasksResult) ?? []).map((task) => ({
      ...task,
      difficulty: task.difficulty as Difficulty,
    })),
    habits: (unwrap(habitsResult) ?? []).flatMap((row) => row.habits ?? []),
    games: (unwrap(gamesResult) ?? []).map((row) => ({
      name: row.game ?? t("Без названия"),
      minutes: Math.ceil((Date.parse(row.ended_at!) - Date.parse(row.started_at)) / 60_000),
    })),
  };
}
