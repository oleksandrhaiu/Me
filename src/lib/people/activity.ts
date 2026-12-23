import "server-only";
import { type Activity, activityOf } from "@/lib/rules/activity";
import { scheduleOf, sinceOf } from "@/lib/rules/habit-days";
import { habitsRate } from "@/lib/rules/habit-stats";
import { visibleTo } from "@/lib/rules/privacy";
import { dayDateAt, zonedClock } from "@/lib/rules/time";
import { loadContext, unwrap } from "@/lib/today/context";
import { getPerson } from "./people";
import type { Profile } from "./types";

/** База отдаёт не больше тысячи строк за раз. */
const PAGE = 1000;

async function allRows<T>(
  load: (from: number, to: number) => PromiseLike<Parameters<typeof unwrap<T[] | null>>[0]>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = unwrap(await load(from, from + PAGE - 1)) ?? [];
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

/**
 * Профиль, а себе и друзьям — ещё серии, выполнение привычек и квадратики. Скрытое не уходит с сервера.
 * Названий задач и привычек здесь нет.
 */
export async function getPersonPage(
  viewer: string,
  id: string,
): Promise<Profile & { activity: Activity | null }> {
  const person = await getPerson(viewer, id);
  if (id !== viewer && (person.friend !== "friends" || person.blocked)) {
    return { ...person, activity: null };
  }
  const { db, dayDate, timeZone, closesAt, settings } = await loadContext(id);
  const shown = visibleTo(viewer, id, settings.privacy);
  const [tasks, logs, habits, skips] = await Promise.all([
    shown.tasks
      ? allRows((from, to) =>
          db
            .from("focus_tasks")
            .select("day_date")
            .match({ user_id: id, status: "done" })
            .is("archived_at", null)
            .lte("day_date", dayDate)
            .order("day_date", { ascending: false })
            .order("id")
            .range(from, to),
        )
      : null,
    shown.habits
      ? allRows((from, to) =>
          db
            .from("habit_logs")
            .select("habit_id, day_date")
            .eq("user_id", id)
            .lte("day_date", dayDate)
            .order("day_date", { ascending: false })
            .order("id")
            .range(from, to),
        )
      : null,
    db
      .from("habits")
      .select("id, created_at, restarted_at, weekdays, schedule, starts_on, ends_on")
      .match({ user_id: id, active: true }),
    db.from("habit_skips").select("habit_id, day_date").eq("user_id", id),
  ]);
  const clock = zonedClock(closesAt, timeZone);
  const rate =
    logs &&
    habitsRate(
      (unwrap(habits) ?? []).map((habit) => {
        const days = logs.filter((log) => log.habit_id === habit.id).map((log) => log.day_date);
        const created = dayDateAt(
          new Date(habit.restarted_at ?? habit.created_at),
          timeZone,
          clock,
        );
        return {
          days,
          since: sinceOf(habit.starts_on, created, days.at(-1)),
          schedule: scheduleOf(habit),
          skips: (unwrap(skips) ?? [])
            .filter((row) => row.habit_id === habit.id)
            .map((row) => row.day_date),
          starts: habit.starts_on,
          ends: habit.ends_on,
        };
      }),
      dayDate,
    );
  return {
    ...person,
    activity: activityOf(
      tasks && tasks.map(({ day_date }) => day_date!),
      logs && logs.map(({ day_date }) => day_date),
      dayDate,
      { rate, squares: shown.activity },
    ),
  };
}
