import { t } from "@/lib/i18n";
import "server-only";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { addDays } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { toRecords } from "./focus-extras";
import type { FocusHistory, GamesHistory } from "./types";

/** За сколько дней показываем записи. Итоги считаются за всё время. */
const FEED_DAYS = 30;
const DAYS_STRIP = 14;
/** Больше строк база за один ответ не отдаёт. */
const PAGE = 1000;

/** Все строки запроса, страница за страницей. */
async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<Parameters<typeof unwrap<T[] | null>>[0]>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const part = unwrap(await page(rows.length, rows.length + PAGE - 1)) ?? [];
    rows.push(...part);
    if (part.length < PAGE) return rows;
  }
}

/** Прошлые дни. Сегодняшние записи клиент уже знает из состояния дня. */
export async function getFocusHistory({
  db,
  userId,
  dayDate,
}: TodayContext): Promise<FocusHistory> {
  const [all, feed] = await Promise.all([
    readAll((from, to) =>
      db
        .from("focus_sessions")
        .select("active_seconds, planned_minutes")
        .eq("user_id", userId)
        .lt("day_date", dayDate)
        .not("ended_at", "is", null)
        .order("id")
        .range(from, to),
    ),
    db
      .from("focus_sessions")
      .select("*, focus_tasks(title)")
      .eq("user_id", userId)
      .lt("day_date", dayDate)
      .gte("day_date", addDays(dayDate, -FEED_DAYS))
      .not("ended_at", "is", null)
      .order("started_at", { ascending: false }),
  ]);
  const days = Map.groupBy(unwrap(feed) ?? [], (row) => row.day_date);

  return {
    minutes: Math.floor(all.reduce((sum, row) => sum + row.active_seconds, 0) / 60),
    pomodoros: all.filter(
      ({ planned_minutes, active_seconds }) =>
        planned_minutes !== null && active_seconds >= planned_minutes * 60,
    ).length,
    days: [...days].flatMap(([day, rows]) => {
      const records = toRecords(
        rows.map((row) => ({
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
      return records.length > 0 ? [{ day, records }] : [];
    }),
  };
}

/** Игры и хорошие дни. Сегодняшние очки клиент добавляет сам. */
export async function getGamesHistory({
  db,
  userId,
  dayDate,
}: TodayContext): Promise<GamesHistory> {
  const [banks, good, streak, recent, sessions] = await Promise.all([
    readAll((from, to) =>
      db.from("game_bank").select("used_minutes").eq("user_id", userId).order("id").range(from, to),
    ),
    db
      .from("days")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .gte("points", DAY_GOAL_POINTS),
    db.from("streaks").select("current").match({ user_id: userId, kind: "slots" }).maybeSingle(),
    db
      .from("days")
      .select("day_date, points, mode")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .gt("day_date", addDays(dayDate, -DAYS_STRIP)),
    db
      .from("game_sessions")
      .select("id, started_at, ended_at, game, game_bank!inner(day_date)")
      .eq("user_id", userId)
      .not("ended_at", "is", null)
      .gte("game_bank.day_date", addDays(dayDate, -FEED_DAYS))
      .order("started_at", { ascending: false }),
  ]);
  if (good.error) throw good.error;

  return {
    minutes: banks.reduce((sum, bank) => sum + bank.used_minutes, 0),
    goodDays: good.count ?? 0,
    streak: unwrap(streak)?.current ?? 0,
    recent: (unwrap(recent) ?? []).map(({ day_date, points, mode }) => ({
      day: day_date,
      good: points >= DAY_GOAL_POINTS,
      rest: mode === "sick" || mode === "grace",
    })),
    sessions: (unwrap(sessions) ?? []).map((row) => ({
      id: row.id,
      day: row.game_bank.day_date,
      name: row.game ?? t("Без названия"),
      startedAt: row.started_at,
      minutes: Math.ceil((Date.parse(row.ended_at!) - Date.parse(row.started_at)) / 60_000),
    })),
  };
}
