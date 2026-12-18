import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isHabitDay, type Weekdays } from "@/lib/rules/habit-days";
import { dayDateAt, zonedClock } from "@/lib/rules/time";
import { assertSameDay, unwrap, type OfflineStamp, type TodayContext } from "./context";

export async function addHabit(
  { db, userId }: TodayContext,
  name: string,
  weekdays: Weekdays,
  id?: string,
  link: HabitLink = null,
) {
  unwrap(await db.from("habits").insert({ id, user_id: userId, name, weekdays, link }));
}

/** Убирает привычку из списка. Её история и рекорд остаются в базе. */
export async function archiveHabit({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("habits").update({ active: false }).match({ id, user_id: userId }));
}

/** Удаляет привычку насовсем: отметки и стрик уходят вместе с ней, очки прошлых дней остаются. */
export async function deleteHabit(context: TodayContext, id: string) {
  await ownHabit(context, id);
  unwrap(await context.db.from("habits").delete().match({ id, user_id: context.userId }));
}

/** Привычка отмечается сама: wake — подъём вовремя, sleep — отбой и подъём вовремя. null — руками. */
export type HabitLink = "wake" | "sleep" | null;

export const readHabitLink = (value: unknown): HabitLink | undefined =>
  value === null || value === "wake" || value === "sleep" ? value : undefined;

export async function setHabitLink(context: TodayContext, id: string, link: HabitLink) {
  await ownHabit(context, id);
  unwrap(await context.db.from("habits").update({ link }).match({ id, user_id: context.userId }));
}

/**
 * Подъём вовремя отмечает привычки, связанные с ним. Если и отбой был вовремя (night), то и
 * привычки режима сна. Только в их день недели.
 */
export async function checkSleepHabits({ db, userId, dayDate, now }: TodayContext, night: boolean) {
  const habits =
    unwrap(
      await db
        .from("habits")
        .select("id, weekdays")
        .match({ user_id: userId, active: true })
        .in("link", night ? ["wake", "sleep"] : ["wake"]),
    ) ?? [];
  const due = habits.filter((habit) => isHabitDay(habit.weekdays, dayDate));
  if (!due.length) return;
  unwrap(
    await db.from("habit_logs").upsert(
      due.map((habit) => ({
        user_id: userId,
        habit_id: habit.id,
        day_date: dayDate,
        done_at: now.toISOString(),
      })),
      { onConflict: "habit_id,day_date", ignoreDuplicates: true },
    ),
  );
}

/** По каким дням недели нужна привычка. */
export async function setHabitDays(context: TodayContext, id: string, weekdays: Weekdays) {
  await ownHabit(context, id);
  unwrap(
    await context.db.from("habits").update({ weekdays }).match({ id, user_id: context.userId }),
  );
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
    await db
      .from("habits")
      .select("id, weekdays, link")
      .match({ id, user_id: userId, active: true })
      .maybeSingle(),
  );
  if (!habit) throw new RuleError(t("Привычка не найдена"), 404);
  if (habit.link) {
    throw new RuleError(t("Отметится сама, когда нажмёшь «Встаю» вовремя"), 409);
  }
  if (!isHabitDay(habit.weekdays, dayDate)) {
    throw new RuleError(t("Сегодня у привычки выходной"), 409);
  }
  unwrap(
    await db
      .from("habit_logs")
      .upsert(
        { ...key, done_at: now.toISOString(), client_done_at: stamp.clientAt ?? null },
        { onConflict: "habit_id,day_date", ignoreDuplicates: true },
      ),
  );
}

export interface HabitDetails {
  id: string;
  name: string;
  active: boolean;
  /** День, когда привычку завели. */
  since: string;
  /** Дни с отметкой. */
  days: string[];
  /** Рекорд из закрытых дней: после сброса начинается заново. */
  best: number;
  weekdays: Weekdays;
}

async function ownHabit({ db, userId }: TodayContext, id: string) {
  const habit = unwrap(
    await db
      .from("habits")
      .select("id, name, active, created_at, restarted_at, weekdays")
      .match({ id, user_id: userId })
      .maybeSingle(),
  );
  if (!habit) throw new RuleError(t("Привычка не найдена"), 404);
  return habit;
}

/** Всё о привычке для её карточки: когда завели, по каким дням отмечали, рекорд. */
export async function loadHabit(context: TodayContext, id: string): Promise<HabitDetails> {
  const { db, userId, timeZone, closesAt } = context;
  const habit = await ownHabit(context, id);
  const [logs, streak] = await Promise.all([
    db.from("habit_logs").select("day_date").match({ habit_id: id, user_id: userId }),
    db.from("streaks").select("best").match({ user_id: userId, kind: "habit", habit_id: id }),
  ]);
  return {
    id,
    name: habit.name,
    active: habit.active,
    since: dayDateAt(
      new Date(habit.restarted_at ?? habit.created_at),
      timeZone,
      zonedClock(closesAt, timeZone),
    ),
    days: (unwrap(logs) ?? []).map(({ day_date }) => day_date).toSorted(),
    best: unwrap(streak)?.[0]?.best ?? 0,
    weekdays: habit.weekdays,
  };
}

export async function renameHabit(context: TodayContext, id: string, name: string) {
  await ownHabit(context, id);
  unwrap(await context.db.from("habits").update({ name }).match({ id, user_id: context.userId }));
}

/** Начать заново: история отметок, стрик и рекорд стираются. Привычка остаётся в списке. */
export async function resetHabit(context: TodayContext, id: string) {
  const { db, userId } = context;
  await ownHabit(context, id);
  unwrap(await db.from("habit_logs").delete().match({ habit_id: id, user_id: userId }));
  unwrap(await db.from("streaks").delete().match({ user_id: userId, kind: "habit", habit_id: id }));
  unwrap(
    await db
      .from("habits")
      .update({ restarted_at: context.now.toISOString() })
      .match({ id, user_id: userId }),
  );
}

export async function restoreHabit(context: TodayContext, id: string) {
  await ownHabit(context, id);
  unwrap(
    await context.db.from("habits").update({ active: true }).match({ id, user_id: context.userId }),
  );
}

/** Привычки в архиве: их можно вернуть. */
export async function listArchivedHabits({ db, userId }: TodayContext) {
  return (
    unwrap(
      await db
        .from("habits")
        .select("id, name")
        .match({ user_id: userId, active: false })
        .order("created_at", { ascending: false }),
    ) ?? []
  );
}
