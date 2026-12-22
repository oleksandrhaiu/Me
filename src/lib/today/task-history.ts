import "server-only";
import type { Difficulty } from "@/lib/rules/points";
import { dayDateAt, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import type { HistoryPage } from "./types";

/** Дел за раз: остальное — кнопкой «Показать ещё». */
export const HISTORY_PAGE = 10;

/** Поиск идёт в базе: из строки убираем то, что ломает фильтр PostgREST. */
const cleanQuery = (query: string) =>
  query
    .replace(/[%_,()*\\]/g, " ")
    .trim()
    .slice(0, 100);

/**
 * Выполненные или корзина порцией, со сдвигом from. С query — только дела, где это есть
 * в названии или заметке.
 */
export async function getTaskHistory(
  { db, userId, timeZone, closesAt }: TodayContext,
  kind: "done" | "archive",
  { from = 0, query = "" }: { from?: number; query?: string } = {},
): Promise<HistoryPage> {
  let request = db
    .from("focus_tasks")
    .select("id, title, day_date, note, difficulty, status, archived_at, list_id, parent_id")
    .eq("user_id", userId);
  request =
    kind === "done"
      ? request
          .eq("status", "done")
          .is("archived_at", null)
          .order("day_date", { ascending: false })
          .order("done_at", { ascending: false })
      : request
          .not("archived_at", "is", null)
          .order("archived_at", { ascending: false })
          // Главное дело — раньше подзадач, ушедших вместе с ним.
          .order("parent_id", { nullsFirst: true });
  const text = cleanQuery(query);
  if (text) request = request.or(`title.ilike.%${text}%,note.ilike.%${text}%`);
  const rows = unwrap(await request.range(from, from + HISTORY_PAGE)) ?? [];
  const closeTime = zonedClock(closesAt, timeZone);

  return {
    more: rows.length > HISTORY_PAGE,
    tasks: rows.slice(0, HISTORY_PAGE).map((task) => ({
      id: task.id,
      title: task.title,
      // У сделанного дела дата есть всегда, у дела из корзины день — когда его убрали.
      day:
        kind === "done"
          ? task.day_date!
          : dayDateAt(new Date(task.archived_at!), timeZone, closeTime),
      note: task.note,
      difficulty: task.difficulty as Difficulty,
      done: task.status === "done",
      listId: task.list_id,
      parentId: task.parent_id,
      archivedAt: task.archived_at,
    })),
  };
}
