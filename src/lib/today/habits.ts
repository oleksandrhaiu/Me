import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { assertSameDay, unwrap, type OfflineStamp, type TodayContext } from "./context";

export async function addHabit({ db, userId }: TodayContext, name: string, id?: string) {
  unwrap(await db.from("habits").insert({ id, user_id: userId, name }));
}

/** Убирает привычку из списка. Её история и рекорд остаются в базе. */
export async function archiveHabit({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("habits").update({ active: false }).match({ id, user_id: userId }));
}

export async function checkHabit(
  context: TodayContext,
  id: string,
  done: boolean,
  stamp: OfflineStamp,
) {
  assertSameDay(context, stamp);
  const { db, userId, dayDate, now } = context;
  const key = { user_id: userId, habit_id: id, day_date: dayDate };
  if (!done) {
    unwrap(await db.from("habit_logs").delete().match(key));
    return;
  }

  const habit = unwrap(
    await db.from("habits").select("id").match({ id, user_id: userId, active: true }).maybeSingle(),
  );
  if (!habit) throw new RuleError(t("Привычка не найдена"), 404);
  unwrap(
    await db
      .from("habit_logs")
      .upsert(
        { ...key, done_at: now.toISOString(), client_done_at: stamp.clientAt ?? null },
        { onConflict: "habit_id,day_date", ignoreDuplicates: true },
      ),
  );
}
