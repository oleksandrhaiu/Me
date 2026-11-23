import "server-only";
import { RuleError } from "@/lib/rules/error";
import { loadContext, unwrap } from "./context";

export async function addHabit(userId: string, name: string) {
  const { db } = await loadContext(userId);
  unwrap(await db.from("habits").insert({ user_id: userId, name }));
}

/** Убирает привычку из списка. Её история и рекорд остаются в базе. */
export async function archiveHabit(userId: string, id: string) {
  const { db } = await loadContext(userId);
  unwrap(await db.from("habits").update({ active: false }).match({ id, user_id: userId }));
}

export async function checkHabit(userId: string, id: string, done: boolean) {
  const { db, dayDate, now } = await loadContext(userId);
  const key = { user_id: userId, habit_id: id, day_date: dayDate };
  if (!done) {
    unwrap(await db.from("habit_logs").delete().match(key));
    return;
  }

  const habit = unwrap(
    await db.from("habits").select("id").match({ id, user_id: userId, active: true }).maybeSingle(),
  );
  if (!habit) throw new RuleError("Привычка не найдена", 404);
  unwrap(
    await db
      .from("habit_logs")
      .upsert(
        { ...key, done_at: now.toISOString() },
        { onConflict: "habit_id,day_date", ignoreDuplicates: true },
      ),
  );
}
