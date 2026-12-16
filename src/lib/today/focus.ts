import "server-only";
import { RuleError } from "@/lib/rules/error";
import { focusSeconds } from "@/lib/rules/focus";
import type { Tables } from "@/lib/supabase/database.types";
import { unwrap, type TodayContext } from "./context";

const UNIQUE_VIOLATION = "23505";
const MAX_DISTRACTIONS = 50;

async function findActive({ db, userId }: TodayContext): Promise<Tables<"focus_sessions"> | null> {
  return unwrap(
    await db
      .from("focus_sessions")
      .select()
      .eq("user_id", userId)
      .is("ended_at", null)
      .maybeSingle(),
  );
}

async function requireActive(context: TodayContext) {
  const session = await findActive(context);
  if (!session) throw new RuleError("Фокус уже закончился");
  return session;
}

const secondsAt = (session: Tables<"focus_sessions">, at: Date) =>
  focusSeconds(
    {
      plannedMinutes: session.planned_minutes,
      resumedAt: session.resumed_at,
      activeSeconds: session.active_seconds,
    },
    at.getTime(),
  );

export async function startFocus(
  context: TodayContext,
  { id, taskId, plannedMinutes }: { id?: string; taskId: string | null; plannedMinutes: number | null },
) {
  const { db, userId, dayDate, now } = context;
  const [game, task] = await Promise.all([
    db.from("game_sessions").select("id").eq("user_id", userId).is("ended_at", null).maybeSingle(),
    taskId
      ? db
          .from("focus_tasks")
          .select("id")
          .match({ id: taskId, user_id: userId, day_date: dayDate })
          .maybeSingle()
      : null,
  ]);
  if (unwrap(game)) throw new RuleError("Сначала заверши игру");
  if (task && !unwrap(task)) throw new RuleError("Задача не найдена", 404);

  const startedAt = now.toISOString();
  const { error } = await db.from("focus_sessions").insert({
    id,
    user_id: userId,
    day_date: dayDate,
    task_id: taskId,
    planned_minutes: plannedMinutes,
    started_at: startedAt,
    resumed_at: startedAt,
  });
  if (error?.code === UNIQUE_VIOLATION) throw new RuleError("Фокус уже идёт");
  if (error) throw error;
}

export async function pauseFocus(context: TodayContext) {
  const session = await requireActive(context);
  if (!session.resumed_at) return;
  unwrap(
    await context.db
      .from("focus_sessions")
      .update({ active_seconds: secondsAt(session, context.now), resumed_at: null })
      // Повторный запрос не прибавит то же время дважды.
      .match({ id: session.id, resumed_at: session.resumed_at }),
  );
}

export async function resumeFocus(context: TodayContext) {
  const session = await requireActive(context);
  unwrap(
    await context.db
      .from("focus_sessions")
      .update({ resumed_at: context.now.toISOString() })
      .eq("id", session.id)
      .is("ended_at", null)
      .is("resumed_at", null),
  );
}

/** Завершает фокус, если он идёт. Для прошедшего дня at — момент его закрытия. */
export async function finishFocus(context: TodayContext, at: Date) {
  const session = await findActive(context);
  if (!session || session.day_date > context.dayDate) return;
  unwrap(
    await context.db
      .from("focus_sessions")
      .update({
        active_seconds: secondsAt(session, at),
        resumed_at: null,
        ended_at: at.toISOString(),
      })
      .eq("id", session.id)
      .is("ended_at", null),
  );
}

/** Отвлекающая мысль: записал и вернулся к делу. */
export async function noteDistraction(context: TodayContext, text: string) {
  const session = await requireActive(context);
  if (session.distractions.length >= MAX_DISTRACTIONS) return;
  unwrap(
    await context.db
      .from("focus_sessions")
      .update({ distractions: [...session.distractions, text] })
      .eq("id", session.id),
  );
}
