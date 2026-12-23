import { t } from "@/lib/i18n";
import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { toCsv } from "@/lib/rules/csv";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadContext } from "@/lib/today/context";

const PAGE = 1000;

// Supabase отдаёт не больше 1000 строк за запрос.
async function fetchAll<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

type Db = ReturnType<typeof createAdminClient>;
type Time = (iso: string | null) => string | null;
type Exporter = (db: Db, userId: string, time: Time) => Promise<string>;

const exporters = {
  async days(db, userId, time) {
    const [days, sleep, banks] = await Promise.all([
      fetchAll((from, to) =>
        db
          .from("days")
          .select()
          .eq("user_id", userId)
          .not("closed_at", "is", null)
          .order("day_date")
          .range(from, to),
      ),
      fetchAll((from, to) =>
        db.from("sleep_logs").select().eq("user_id", userId).order("day_date").range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("game_bank")
          .select()
          .eq("user_id", userId)
          .order("day_date")
          .order("source")
          .range(from, to),
      ),
    ]);
    const sleepByDay = new Map(sleep.map((log) => [log.day_date, log]));
    const played = new Map<string, number>();
    for (const bank of banks) {
      played.set(bank.day_date, (played.get(bank.day_date) ?? 0) + bank.used_minutes);
    }
    return toCsv(
      [
        t("день"),
        t("режим"),
        t("сон"),
        t("отбой"),
        t("подъём"),
        t("сон, мин"),
        t("задач"),
        t("закрыто"),
        t("очки"),
        t("доступ к играм"),
        t("игры, мин"),
      ],
      days.map((day) => {
        const log = sleepByDay.get(day.day_date);
        return [
          day.day_date,
          day.mode,
          day.sleep_status,
          time(log?.bedtime_at ?? null),
          time(log?.wake_at ?? null),
          log?.duration_minutes,
          day.slots_total,
          day.slots_done,
          day.points,
          day.gate_status,
          played.get(day.day_date) ?? 0,
        ];
      }),
    );
  },

  async tasks(db, userId, time) {
    const tasks = await fetchAll((from, to) =>
      db
        .from("focus_tasks")
        .select("*, task_lists(title)")
        .eq("user_id", userId)
        .order("day_date")
        .order("id")
        .range(from, to),
    );
    return toCsv(
      [
        t("день"),
        t("задача"),
        t("приоритет"),
        t("сложность"),
        t("было на деле"),
        t("статус"),
        t("закрыта"),
        t("заметка"),
        t("переносов"),
        t("почему оставлена"),
        t("список"),
        t("метки"),
      ],
      tasks.map((task) => [
        task.day_date,
        task.title,
        task.priority,
        task.difficulty,
        task.felt,
        task.status,
        time(task.done_at),
        task.note,
        task.carry_count,
        task.keep_reason,
        task.task_lists?.title,
        task.tags.join("; "),
      ]),
    );
  },

  async habits(db, userId, time) {
    const [habits, logs, amounts, skips, notes] = await Promise.all([
      fetchAll((from, to) =>
        db.from("habits").select().eq("user_id", userId).order("id").range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("habit_logs")
          .select()
          .eq("user_id", userId)
          .order("day_date")
          .order("id")
          .range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("habit_amounts")
          .select()
          .eq("user_id", userId)
          .order("day_date")
          .order("habit_id")
          .range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("habit_skips")
          .select()
          .eq("user_id", userId)
          .order("day_date")
          .order("habit_id")
          .range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("habit_notes")
          .select()
          .eq("user_id", userId)
          .order("day_date")
          .order("habit_id")
          .range(from, to),
      ),
    ]);
    const names = new Map(habits.map((habit) => [habit.id, habit.name]));
    const keyOf = (row: { habit_id: string; day_date: string }) =>
      `${row.habit_id}/${row.day_date}`;
    const done = new Map(logs.map((log) => [keyOf(log), log.done_at]));
    const counted = new Map(amounts.map((row) => [keyOf(row), row.amount]));
    const skipped = new Set(skips.map(keyOf));
    const noted = new Map(notes.map((row) => [keyOf(row), row.note]));
    // Начатая, но не набранная цель, пропуск и заметка тоже попадают в выгрузку: без времени отметки.
    const rows = [
      ...logs,
      ...amounts.filter((row) => !done.has(keyOf(row))),
      ...skips.filter((row) => !done.has(keyOf(row)) && !counted.has(keyOf(row))),
      ...notes.filter(
        (row) => !done.has(keyOf(row)) && !counted.has(keyOf(row)) && !skipped.has(keyOf(row)),
      ),
    ].toSorted((a, b) => a.day_date.localeCompare(b.day_date));
    return toCsv(
      [t("день"), t("привычка"), t("отмечена"), t("набрано"), t("пропуск"), t("заметка")],
      rows.map((row) => [
        row.day_date,
        names.get(row.habit_id),
        time(done.get(keyOf(row)) ?? null),
        counted.get(keyOf(row)),
        skipped.has(keyOf(row)) ? t("да") : "",
        noted.get(keyOf(row)),
      ]),
    );
  },

  async sessions(db, userId, time) {
    const sessions = await fetchAll((from, to) =>
      db.from("game_sessions").select().eq("user_id", userId).order("started_at").range(from, to),
    );
    return toCsv(
      [t("начало"), t("конец"), t("план, мин"), t("чем закончилась"), t("игра")],
      sessions.map((session) => [
        time(session.started_at),
        time(session.ended_at),
        session.planned_minutes,
        session.ended_reason,
        session.game,
      ]),
    );
  },

  async focus(db, userId, time) {
    const [sessions, tasks] = await Promise.all([
      fetchAll((from, to) =>
        db
          .from("focus_sessions")
          .select()
          .eq("user_id", userId)
          .order("started_at")
          .range(from, to),
      ),
      fetchAll((from, to) =>
        db
          .from("focus_tasks")
          .select("id, title")
          .eq("user_id", userId)
          .order("id")
          .range(from, to),
      ),
    ]);
    const titles = new Map(tasks.map((task) => [task.id, task.title]));
    return toCsv(
      [
        t("день"),
        t("начало"),
        t("конец"),
        t("фокус, мин"),
        t("задача"),
        t("отвлечения"),
        t("вручную"),
      ],
      sessions.map((session) => [
        session.day_date,
        time(session.started_at),
        time(session.ended_at),
        Math.floor(session.active_seconds / 60),
        session.title ?? (session.task_id && titles.get(session.task_id)),
        session.distractions.join("; "),
        session.manual,
      ]),
    );
  },

  async unlocks(db, userId, time) {
    const unlocks = await fetchAll((from, to) =>
      db.from("emergency_unlocks").select().eq("user_id", userId).order("at").range(from, to),
    );
    return toCsv(
      [t("когда"), t("зачем"), t("выдано, мин"), t("сгорел стрик"), t("списано из банка, мин")],
      unlocks.map((unlock) => [
        time(unlock.at),
        unlock.reason,
        unlock.granted_minutes,
        unlock.cost_streak,
        unlock.cost_bank_minutes,
      ]),
    );
  },
} satisfies Record<string, Exporter>;

export type Dataset = keyof typeof exporters;

export function isDataset(value: string): value is Dataset {
  return Object.hasOwn(exporters, value);
}

export async function exportCsv(userId: string, dataset: Dataset): Promise<string> {
  const { db, timeZone } = await loadContext(userId);
  // Шведский формат совпадает с ISO: «2026-03-04 07:15», таблицы его понимают.
  const format = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    dateStyle: "short",
    timeStyle: "short",
  });
  return exporters[dataset](db, userId, (iso) => (iso ? format.format(new Date(iso)) : null));
}
