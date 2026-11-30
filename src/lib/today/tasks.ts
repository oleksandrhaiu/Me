import "server-only";
import { RuleError } from "@/lib/rules/error";
import { assertCanAddSlot, assertCanEditSlots, assertNoteForImportant } from "@/lib/rules/tasks";
import {
  assertSameDay,
  loadContext,
  unwrap,
  type OfflineStamp,
  type TodayContext,
} from "./context";

export interface TaskPatch extends OfflineStamp {
  done?: boolean;
  note?: string;
  keepReason?: string;
}

// Менять можно только задачи текущего дня: прошлые дни закрыты.
async function findTodayTask({ db, userId, dayDate }: TodayContext, id: string) {
  const task = unwrap(
    await db
      .from("focus_tasks")
      .select()
      .match({ id, user_id: userId, day_date: dayDate })
      .maybeSingle(),
  );
  if (!task) throw new RuleError("Задача не найдена", 404);
  return task;
}

export async function addTask(userId: string, title: string, isImportant: boolean) {
  const { db, now, dayDate, tasksLockAt } = await loadContext(userId);
  const { count, error } = await db
    .from("focus_tasks")
    .select("*", { count: "exact", head: true })
    .match({ user_id: userId, day_date: dayDate });
  if (error) throw error;
  assertCanAddSlot(now, tasksLockAt, count ?? 0);

  unwrap(
    await db
      .from("focus_tasks")
      .insert({ user_id: userId, day_date: dayDate, title, is_important: isImportant }),
  );
}

export async function updateTask(userId: string, id: string, patch: TaskPatch) {
  const context = await loadContext(userId);
  assertSameDay(context, patch);
  const task = await findTodayTask(context, id);

  const wasDone = task.status === "done";
  const done = patch.done ?? wasDone;
  const note = patch.note === undefined ? task.note : patch.note || null;
  assertNoteForImportant(task.is_important, done, note);

  const justDone = done && !wasDone;
  unwrap(
    await context.db
      .from("focus_tasks")
      .update({
        status: done ? "done" : "open",
        done_at: justDone ? context.now.toISOString() : done ? task.done_at : null,
        client_done_at: justDone ? (patch.clientAt ?? null) : done ? task.client_done_at : null,
        note,
        keep_reason: patch.keepReason || task.keep_reason,
      })
      .match({ id, user_id: userId }),
  );
}

export async function deleteTask(userId: string, id: string) {
  const context = await loadContext(userId);
  assertCanEditSlots(context.now, context.tasksLockAt);
  await findTodayTask(context, id);
  unwrap(await context.db.from("focus_tasks").delete().match({ id, user_id: userId }));
}
