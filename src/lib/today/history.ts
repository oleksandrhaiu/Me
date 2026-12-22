import { t } from "@/lib/i18n";
import "server-only";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { addDays } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { toRecords } from "./focus-extras";
import { MANUAL } from "./game-records";
import type { FocusHistory, FocusPage, GamesHistory, GamesPage } from "./types";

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

/** Записей фокуса и игр за раз: остальное — кнопкой «Показать ещё». */
export const HISTORY_ROWS = 10;

/**
 * Порция записей прошлых дней, начиная с тех, что раньше before (время начала). Сегодняшние
 * клиент уже знает из состояния дня. Короче минуты записи не бывает — такие и не берём.
 */
export async function getFocusPage(
  { db, userId, dayDate }: TodayContext,
  before?: string,
): Promise<FocusPage> {
  let query = db
    .from("focus_sessions")
    .select("*, focus_tasks(title)")
    .eq("user_id", userId)
    .lt("day_date", dayDate)
    .not("ended_at", "is", null)
    .gte("active_seconds", 60)
    .order("started_at", { ascending: false })
    .limit(HISTORY_ROWS + 1);
  if (before) query = query.lt("started_at", before);
  const rows = unwrap(await query) ?? [];
  const days = Map.groupBy(rows.slice(0, HISTORY_ROWS), (row) => row.day_date);
  return {
    more: rows.length > HISTORY_ROWS,
    days: [...days].map(([day, part]) => ({
      day,
      records: toRecords(
        part.map((row) => ({
          id: row.id,
          taskId: row.task_id,
          title: row.title,
          taskTitle: row.focus_tasks?.title ?? null,
          startedAt: row.started_at,
          seconds: row.active_seconds,
          manual: row.manual,
          ended: true,
        })),
      ),
    })),
  };
}

/** Итоги за всё время и первая порция записей. */
export async function getFocusHistory(context: TodayContext): Promise<FocusHistory> {
  const { db, userId, dayDate } = context;
  const [all, page] = await Promise.all([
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
    getFocusPage(context),
  ]);
  return {
    ...page,
    minutes: Math.floor(all.reduce((sum, row) => sum + row.active_seconds, 0) / 60),
    pomodoros: all.filter(
      ({ planned_minutes, active_seconds }) =>
        planned_minutes !== null && active_seconds >= planned_minutes * 60,
    ).length,
  };
}

/** Игры и хорошие дни. Сегодняшние очки клиент добавляет сам. */
export async function getGamesHistory(context: TodayContext): Promise<GamesHistory> {
  const { db, userId, dayDate } = context;
  const [banks, good, streak, recent, page, today] = await Promise.all([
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
    getGamesPage(context),
    db
      .from("game_sessions")
      .select("started_at, ended_at, game_bank!inner(day_date)")
      .eq("user_id", userId)
      .not("ended_at", "is", null)
      .eq("game_bank.day_date", dayDate),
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
    playedToday: (unwrap(today) ?? []).reduce(
      (sum, row) => sum + minutesOf(row.started_at, row.ended_at!),
      0,
    ),
    ...page,
  };
}

const minutesOf = (startedAt: string, endedAt: string) =>
  Math.ceil((Date.parse(endedAt) - Date.parse(startedAt)) / 60_000);

/** Порция сыгранного, старше before (время начала), последние сверху. */
export async function getGamesPage(
  { db, userId }: TodayContext,
  before?: string,
): Promise<GamesPage> {
  let query = db
    .from("game_sessions")
    .select("id, started_at, ended_at, game, motive, game_bank!inner(day_date)")
    .eq("user_id", userId)
    .not("ended_at", "is", null)
    .order("started_at", { ascending: false })
    .limit(HISTORY_ROWS + 1);
  if (before) query = query.lt("started_at", before);
  const rows = unwrap(await query) ?? [];
  return {
    more: rows.length > HISTORY_ROWS,
    sessions: rows.slice(0, HISTORY_ROWS).map((row) => ({
      id: row.id,
      day: row.game_bank.day_date,
      name: row.game ?? t("Без названия"),
      startedAt: row.started_at,
      minutes: minutesOf(row.started_at, row.ended_at!),
      manual: row.motive === MANUAL,
    })),
  };
}
