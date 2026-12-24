import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import type { Difficulty } from "@/lib/rules/points";
import { isRepeat, nextRepeat, type Remind, type Repeat } from "@/lib/rules/repeat";
import { assertCanRate, assertHardTask, assertParent, type Priority } from "@/lib/rules/tasks";
import { assertSameDay, unwrap, type OfflineStamp, type TodayContext } from "./context";

export interface NewTask {
  id?: string;
  title: string;
  difficulty: Difficulty;
  priority: Priority;
  day: string | null;
  note?: string;
  plan?: string;
  tags?: string[];
  listId?: string | null;
  parentId?: string | null;
  time?: string | null;
  reminds?: Remind[];
  repeat?: Repeat | null;
}

export interface TaskPatch extends OfflineStamp {
  done?: boolean;
  title?: string;
  note?: string;
  plan?: string;
  keepReason?: string;
  felt?: Difficulty;
  difficulty?: Difficulty;
  priority?: Priority;
  day?: string | null;
  time?: string | null;
  reminds?: Remind[];
  repeat?: Repeat | null;
  pinned?: boolean;
  tags?: string[];
  listId?: string | null;
  parentId?: string | null;
}

// Прошлые дни закрыты: менять можно дела на сегодня, на будущее, без даты и открытые просроченные.
export async function findTask({ db, userId, dayDate }: TodayContext, id: string) {
  const task = unwrap(
    await db
      .from("focus_tasks")
      .select()
      .match({ id, user_id: userId })
      .or(`day_date.is.null,day_date.gte.${dayDate},status.eq.open`)
      .maybeSingle(),
  );
  if (!task) throw new RuleError(t("Задача не найдена"), 404);
  return task;
}

async function assertHardFits(
  { db, userId }: TodayContext,
  difficulty: Difficulty,
  day: string | null,
  exceptId?: string,
) {
  if (difficulty !== "hard" || day === null) return;
  const hard =
    unwrap(
      await db
        .from("focus_tasks")
        .select("id")
        .match({ user_id: userId, day_date: day, difficulty: "hard" }),
    ) ?? [];
  assertHardTask(difficulty, hard.filter((task) => task.id !== exceptId).length);
}

/** Начать можно и дело на другой день, но сложных за сегодня всё равно не больше двух. */
export async function assertCanFocus(context: TodayContext, id: string) {
  const { db, userId, dayDate } = context;
  const task = await findTask(context, id);
  if (task.difficulty !== "hard" || task.day_date === dayDate) return;
  const [planned, started] = await Promise.all([
    db
      .from("focus_tasks")
      .select("id")
      .match({ user_id: userId, day_date: dayDate, difficulty: "hard" }),
    db
      .from("focus_sessions")
      .select("task_id, focus_tasks!inner(difficulty)")
      .match({ user_id: userId, day_date: dayDate, "focus_tasks.difficulty": "hard" }),
  ]);
  const others = new Set([
    ...(unwrap(planned) ?? []).map((item) => item.id),
    ...(unwrap(started) ?? []).map((item) => item.task_id),
  ]);
  others.delete(id);
  assertHardTask("hard", others.size);
}

/** Чужой список или дело подставить нельзя: оба ищем только среди своих. */
async function assertPlace(
  { db, userId }: TodayContext,
  { id, listId, parentId }: { id?: string; listId?: string | null; parentId?: string | null },
) {
  if (listId) {
    const list = unwrap(
      await db.from("task_lists").select("id").match({ id: listId, user_id: userId }).maybeSingle(),
    );
    if (!list) throw new RuleError(t("Список не найден"), 404);
  }
  if (parentId) {
    const parent = unwrap(
      await db
        .from("focus_tasks")
        .select("id, parent_id")
        .match({ id: parentId, user_id: userId, status: "open" })
        .maybeSingle(),
    );
    if (!parent) throw new RuleError(t("Главная задача не найдена"), 404);
    const subtasks = id
      ? unwrap(
          await db
            .from("focus_tasks")
            .select("id")
            .match({ parent_id: id, user_id: userId })
            .neq("status", "carried")
            .limit(1),
        )
      : null;
    assertParent(id, parent, (subtasks ?? []).length > 0);
  }
}

export async function addTask(
  context: TodayContext,
  { day, listId, parentId, time, reminds, repeat, ...task }: NewTask,
) {
  await Promise.all([
    assertHardFits(context, task.difficulty, day),
    assertPlace(context, { id: task.id, listId, parentId }),
  ]);
  unwrap(
    await context.db.from("focus_tasks").insert({
      ...task,
      user_id: context.userId,
      day_date: day,
      list_id: listId,
      parent_id: parentId,
      ...schedule(day, time ?? null, reminds ?? [], repeat ?? null),
    }),
  );
}

/** Без даты нет ни времени, ни повтора, без времени нет напоминания. */
function schedule(
  day: string | null,
  time: string | null,
  reminds: number[],
  repeat: string | null,
) {
  const at = day === null ? null : time;
  return {
    due_time: at,
    reminds: at === null ? [] : reminds,
    // Прежний столбец: с ним задача без времени не прошла бы проверку базы.
    remind_minutes: null,
    repeat: day === null ? null : repeat,
  };
}

export async function updateTask(context: TodayContext, id: string, patch: TaskPatch) {
  assertSameDay(context, patch);
  const { db, userId, dayDate, now } = context;
  const task = await findTask(context, id);
  await assertPlace(context, { id, listId: patch.listId, parentId: patch.parentId });

  const wasDone = task.status === "done";
  const done = patch.done ?? wasDone;
  const justDone = done && !wasDone;
  const difficulty = patch.difficulty ?? (task.difficulty as Difficulty);
  if (patch.day !== undefined && done) throw new RuleError(t("Задача уже сделана"));
  // Сделанное раньше срока засчитывается сегодня, а прежний день помним: в списке дело
  // остаётся в своём разделе. Снял отметку — дело возвращается туда же.
  const before = task.done_from === "none" ? null : (task.done_from ?? task.day_date);
  const day = done
    ? dayDate
    : patch.day !== undefined
      ? patch.day
      : wasDone && before !== null && before < dayDate
        ? dayDate
        : wasDone
          ? before
          : task.day_date;
  const doneFrom = justDone ? (task.day_date ?? "none") : done ? task.done_from : null;

  if (difficulty !== task.difficulty) {
    const sessions =
      unwrap(
        await db
          .from("focus_sessions")
          .select("active_seconds, ended_at")
          .match({ task_id: id, manual: false }),
      ) ?? [];
    // У идущего таймера секунды ещё не записаны, поэтому он тоже считается началом работы.
    assertCanRate(
      done,
      sessions.reduce((sum, item) => sum + item.active_seconds + (item.ended_at ? 0 : 1), 0),
    );
  }
  if (!done && (difficulty !== task.difficulty || day !== task.day_date)) {
    await assertHardFits(context, difficulty, day, id);
  }

  unwrap(
    await db
      .from("focus_tasks")
      .update({
        status: done ? "done" : "open",
        done_at: justDone ? now.toISOString() : done ? task.done_at : null,
        done_from: doneFrom,
        client_done_at: justDone ? (patch.clientAt ?? null) : done ? task.client_done_at : null,
        title: patch.title ?? task.title,
        note: patch.note === undefined ? task.note : patch.note || null,
        plan: patch.plan === undefined ? task.plan : patch.plan || null,
        felt: done ? (patch.felt ?? task.felt) : null,
        keep_reason: patch.keepReason || task.keep_reason,
        priority: patch.priority ?? task.priority,
        difficulty,
        day_date: day,
        // Дату поставили руками — дело больше не просрочено с прошлого дня.
        ...(patch.day !== undefined && { carried_from_date: null }),
        ...schedule(
          day,
          patch.time === undefined ? (task.due_time?.slice(0, 5) ?? null) : patch.time,
          patch.reminds === undefined ? task.reminds : patch.reminds,
          patch.repeat === undefined ? task.repeat : patch.repeat,
        ),
        pinned: patch.pinned,
        tags: patch.tags,
        list_id: patch.listId,
        parent_id: patch.parentId,
      })
      .match({ id, user_id: userId }),
  );
  // Повторяющееся дело: сделал — следующее уже стоит на свой день.
  const repeat = patch.repeat === undefined ? task.repeat : patch.repeat;
  if (justDone && isRepeat(repeat)) {
    unwrap(
      await db.from("focus_tasks").insert({
        user_id: userId,
        title: patch.title ?? task.title,
        difficulty,
        priority: patch.priority ?? task.priority,
        note: task.note,
        tags: patch.tags ?? task.tags,
        list_id: patch.listId === undefined ? task.list_id : patch.listId,
        day_date: nextRepeat(task.day_date ?? dayDate, repeat, dayDate),
        due_time: task.due_time,
        reminds: task.reminds,
        repeat,
      }),
    );
  }
}

/** Насовсем. Из корзины — и сделанное давно, вместе с подзадачами, которые ушли туда с ним. */
export async function deleteTask(context: TodayContext, id: string) {
  const { db, userId } = context;
  const key = { id, user_id: userId };
  const found = unwrap(await db.from("focus_tasks").select("archived_at").match(key).maybeSingle());
  if (found?.archived_at) {
    unwrap(
      await db
        .from("focus_tasks")
        .delete()
        .match({ parent_id: id, user_id: userId, archived_at: found.archived_at }),
    );
  } else {
    await findTask(context, id);
  }
  unwrap(await db.from("focus_tasks").delete().match(key));
}

export async function emptyTrash({ db, userId }: TodayContext) {
  unwrap(
    await db.from("focus_tasks").delete().eq("user_id", userId).not("archived_at", "is", null),
  );
}

/**
 * Корзина (archived_at). Сделанное дело остаётся в своём дне вместе с очками, поэтому убрать можно
 * и старое. Несделанное теряет дату, иначе каждую ночь переносилось бы дальше. Подзадачи уходят
 * и возвращаются с главным делом: их узнаём по тому же времени.
 */
export async function archiveTask(
  { db, userId, now }: TodayContext,
  id: string,
  archived: boolean,
) {
  const key = { id, user_id: userId };
  const task = unwrap(
    await db
      .from("focus_tasks")
      .select("archived_at")
      .match(key)
      .neq("status", "carried")
      .maybeSingle(),
  );
  if (!task) throw new RuleError(t("Задача не найдена"), 404);
  // Повторный запрос ничего не меняет.
  if ((task.archived_at !== null) === archived) return;
  const parts = db.from("focus_tasks").select("id").match({ parent_id: id, user_id: userId });
  const children = unwrap(
    await (archived ? parts.is("archived_at", null) : parts.eq("archived_at", task.archived_at!)),
  );
  const ids = [id, ...(children ?? []).map((child) => child.id)];
  const change = { archived_at: archived ? now.toISOString() : null };
  const [open, done] = await Promise.all([
    db
      .from("focus_tasks")
      .update({ ...change, day_date: null })
      .match({ user_id: userId, status: "open" })
      .in("id", ids),
    db.from("focus_tasks").update(change).match({ user_id: userId, status: "done" }).in("id", ids),
  ]);
  unwrap(open);
  unwrap(done);
}
