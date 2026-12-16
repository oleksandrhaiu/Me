import "server-only";
import { readNewId } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { DAY_GOAL_POINTS, REWARD, type Difficulty } from "@/lib/rules/points";
import { unwrap, type TodayContext } from "@/lib/today/context";
import { addList } from "@/lib/today/lists";
import { getTodayState } from "@/lib/today/state";
import type { Share, ShareRequest } from "./types";

const MAX_TASKS = 100;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function readShare(value: unknown): ShareRequest | null {
  if (value === undefined || value === null) return null;
  const { kind, id, day } = value as Record<string, unknown>;
  if (kind === "day") return { kind };
  if (kind === "done" && typeof day === "string" && DAY.test(day)) return { kind, day };
  if (kind === "task" || kind === "habit" || kind === "list") {
    const known = readNewId(id);
    if (known) return { kind, id: known };
  }
  throw new RuleError("Неверный запрос", 400);
}

/** Собирает снимок только из своих данных. Заметки, метки и план в него не попадают. */
export async function buildShare(context: TodayContext, request: ShareRequest): Promise<Share> {
  const { db, userId, dayDate } = context;

  if (request.kind === "day") {
    const [{ points }, streak] = await Promise.all([
      getTodayState(context),
      db.from("streaks").select("current").match({ user_id: userId, kind: "slots" }).maybeSingle(),
    ]);
    return {
      kind: "day",
      day: dayDate,
      points: points.total,
      focusMinutes: points.focusMinutes,
      streak: (unwrap(streak)?.current ?? 0) + (points.total >= DAY_GOAL_POINTS ? 1 : 0),
    };
  }

  if (request.kind === "habit") {
    const habit = (await getTodayState(context)).habits.find(({ id }) => id === request.id);
    if (!habit) throw new RuleError("Привычка не найдена", 404);
    return { kind: "habit", name: habit.name, streak: habit.streak };
  }

  if (request.kind === "task") {
    const task = unwrap(
      await db
        .from("focus_tasks")
        .select("title, difficulty")
        .match({ id: request.id, user_id: userId, status: "done" })
        .maybeSingle(),
    );
    if (!task) throw new RuleError("Поделиться можно сделанным делом", 404);
    const difficulty = task.difficulty as Difficulty;
    return { kind: "task", title: task.title, difficulty, points: REWARD[difficulty].bonus };
  }

  if (request.kind === "done") {
    const tasks =
      unwrap(
        await db
          .from("focus_tasks")
          .select("title, difficulty")
          .match({ user_id: userId, status: "done", day_date: request.day })
          .is("archived_at", null)
          .order("done_at")
          .limit(MAX_TASKS),
      ) ?? [];
    if (tasks.length === 0) throw new RuleError("За этот день ничего не сделано");
    return {
      kind: "done",
      day: request.day,
      tasks: tasks.map(({ title, difficulty }) => ({ title, difficulty: difficulty as Difficulty })),
    };
  }

  const [listResult, tasksResult] = await Promise.all([
    db
      .from("task_lists")
      .select("title, emoji")
      .match({ id: request.id, user_id: userId })
      .maybeSingle(),
    db
      .from("focus_tasks")
      .select("id, title, difficulty, parent_id")
      .match({ user_id: userId, list_id: request.id, status: "open" })
      .is("archived_at", null)
      .order("created_at")
      .limit(MAX_TASKS),
  ]);
  const list = unwrap(listResult);
  if (!list) throw new RuleError("Список не найден", 404);
  const tasks = unwrap(tasksResult) ?? [];
  if (tasks.length === 0) throw new RuleError("В списке нет открытых дел");
  return {
    kind: "list",
    ...list,
    tasks: tasks.map(({ title, difficulty, parent_id }) => {
      const parent = tasks.findIndex(({ id }) => id === parent_id);
      return { title, difficulty: difficulty as Difficulty, parent: parent < 0 ? null : parent };
    }),
  };
}

/** Копирует чужой список себе: дела без даты, дальше они живут отдельно от оригинала. */
export async function copyList(
  context: TodayContext,
  source: { kind: "post" | "message"; id: string },
  listId: string | undefined,
) {
  const { db, userId } = context;
  const share = unwrap(
    await db.rpc("shared_item", { p_viewer: userId, p_kind: source.kind, p_id: source.id }),
  ) as Share | null;
  if (share?.kind !== "list") throw new RuleError("Списка уже нет", 404);

  const id = listId ?? crypto.randomUUID();
  await addList(context, id, { title: share.title, emoji: share.emoji, folder_id: null });
  const ids = share.tasks.map(() => crypto.randomUUID());
  unwrap(
    await db.from("focus_tasks").insert(
      share.tasks.map(({ title, difficulty, parent }, index) => ({
        id: ids[index],
        user_id: userId,
        title,
        difficulty,
        day_date: null,
        list_id: id,
        parent_id: parent === null ? null : ids[parent],
      })),
    ),
  );
}
