import "server-only";
import { RuleError } from "@/lib/rules/error";
import { assertCanAddSlot, assertCanEditSlots, assertHardTask, assertNoteForImportant } from "@/lib/rules/tasks";
import type { Difficulty } from "@/lib/rules/points";
import {
  assertSameDay,
  unwrap,
  type OfflineStamp,
  type TodayContext,
} from "./context";

export interface TaskPatch extends OfflineStamp {
  done?: boolean;
  note?: string;
  keepReason?: string;
  felt?: Difficulty;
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

export async function addTask(
  { db, userId, now, dayDate, tasksLockAt }: TodayContext,
  task: { id?: string; title: string; difficulty: Difficulty; plan: string | null },
) {
  const today =
    unwrap(
      await db
        .from("focus_tasks")
        .select("difficulty")
        .match({ user_id: userId, day_date: dayDate }),
    ) ?? [];
  assertCanAddSlot(now, tasksLockAt, today.length);
  const isHard = task.difficulty === "hard";
  assertHardTask(
    task.difficulty,
    task.plan,
    today.filter(({ difficulty }) => difficulty === "hard").length,
  );

  unwrap(
    await db
      .from("focus_tasks")
      // Сложное дело закрывается только с заметкой о результате.
      .insert({ ...task, user_id: userId, day_date: dayDate, is_important: isHard }),
  );
}

export async function updateTask(context: TodayContext, id: string, patch: TaskPatch) {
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
        felt: done ? (patch.felt ?? task.felt) : null,
        keep_reason: patch.keepReason || task.keep_reason,
      })
      .match({ id, user_id: context.userId }),
  );
}

export async function deleteTask(context: TodayContext, id: string) {
  assertCanEditSlots(context.now, context.tasksLockAt);
  await findTodayTask(context, id);
  unwrap(await context.db.from("focus_tasks").delete().match({ id, user_id: context.userId }));
}
