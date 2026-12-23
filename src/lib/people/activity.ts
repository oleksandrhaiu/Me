import "server-only";
import { type Activity, activityOf } from "@/lib/rules/activity";
import { loadContext, unwrap } from "@/lib/today/context";
import { getPerson } from "./people";
import type { Profile } from "./types";

/** База отдаёт не больше тысячи строк за раз. */
const PAGE = 1000;

async function allDays(
  load: (
    from: number,
    to: number,
  ) => PromiseLike<Parameters<typeof unwrap<{ day_date: string | null }[] | null>>[0]>,
): Promise<string[]> {
  const days: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = unwrap(await load(from, from + PAGE - 1)) ?? [];
    days.push(...rows.map(({ day_date }) => day_date!));
    if (rows.length < PAGE) return days;
  }
}

/** Профиль, а себе и друзьям — ещё серии и квадратики. Названий задач и привычек здесь нет. */
export async function getPersonPage(
  viewer: string,
  id: string,
): Promise<Profile & { activity: Activity | null }> {
  const person = await getPerson(viewer, id);
  if (id !== viewer && (person.friend !== "friends" || person.blocked)) {
    return { ...person, activity: null };
  }
  const { db, dayDate } = await loadContext(id);
  const [tasks, habits] = await Promise.all([
    allDays((from, to) =>
      db
        .from("focus_tasks")
        .select("day_date")
        .match({ user_id: id, status: "done" })
        .is("archived_at", null)
        .lte("day_date", dayDate)
        .order("day_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    allDays((from, to) =>
      db
        .from("habit_logs")
        .select("day_date")
        .eq("user_id", id)
        .lte("day_date", dayDate)
        .order("day_date", { ascending: false })
        .order("id")
        .range(from, to),
    ),
  ]);
  return { ...person, activity: activityOf(tasks, habits, dayDate) };
}
