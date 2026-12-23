import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isHabitDay, scheduleOf, type Schedule } from "@/lib/rules/habit-days";
import { habitStats, runUntil } from "@/lib/rules/habit-stats";
import type { HabitPatch } from "@/lib/rules/optimistic";
import { addDays, dayDateAt, zonedClock } from "@/lib/rules/time";
import { assertSameDay, unwrap, type OfflineStamp, type TodayContext } from "./context";

/** Отметить забытое можно не дальше чем за год. */
const MARK_DAYS = 365;

/** Дни недели лежат в weekdays, расписание сложнее — в schedule. */
const scheduleColumns = (schedule: Schedule, clear = false) =>
  schedule === null || Array.isArray(schedule)
    ? { weekdays: schedule, ...(clear && { schedule: null }) }
    : { weekdays: null, schedule: { ...schedule } };

export async function addHabit(
  { db, userId }: TodayContext,
  id: string | undefined,
  { name = "", weekdays = null, link = null, remind = null }: HabitPatch,
) {
  unwrap(
    await db.from("habits").insert({
      id,
      user_id: userId,
      name,
      link,
      ...scheduleColumns(weekdays),
      ...(remind && { remind_at: remind }),
    }),
  );
}

/** Меняет то, что пришло: название, расписание, напоминание, связь со сном. */
export async function updateHabit(
  context: TodayContext,
  id: string,
  { name, weekdays, link, remind }: HabitPatch,
) {
  const habit = await ownHabit(context, id);
  unwrap(
    await context.db
      .from("habits")
      .update({
        ...(name !== undefined && { name }),
        ...(link !== undefined && { link }),
        ...(remind !== undefined && { remind_at: remind }),
        ...(weekdays !== undefined && scheduleColumns(weekdays, Boolean(habit.schedule))),
      })
      .match({ id, user_id: context.userId }),
  );
}

/**
 * Порядок в списке. Числа отрицательные: у новой привычки 0, и она встаёт в конец, кто бы её ни завёл —
 * форма, экран сна или приглашение друга.
 */
export async function orderHabits({ db, userId }: TodayContext, ids: string[]) {
  const saved = await Promise.all(
    ids.map((id, index) =>
      db
        .from("habits")
        .update({ sort_order: index - ids.length })
        .match({ id, user_id: userId }),
    ),
  );
  saved.forEach(unwrap);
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

/**
 * Подъём вовремя отмечает привычки, связанные с ним. Если и отбой был вовремя (night), то и
 * привычки режима сна. Только в их день недели.
 */
export async function checkSleepHabits({ db, userId, dayDate, now }: TodayContext, night: boolean) {
  const habits =
    unwrap(
      await db
        .from("habits")
        .select()
        .match({ user_id: userId, active: true })
        .in("link", night ? ["wake", "sleep"] : ["wake"]),
    ) ?? [];
  const due = habits.filter((habit) => isHabitDay(scheduleOf(habit), dayDate));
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
    await db.from("habits").select().match({ id, user_id: userId, active: true }).maybeSingle(),
  );
  if (!habit) throw new RuleError(t("Привычка не найдена"), 404);
  if (!isHabitDay(scheduleOf(habit), dayDate)) {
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

/**
 * Отметка за прошлый день: история и стрик меняются, а очки и бонус закрытого дня — нет.
 */
export async function markHabitDay(context: TodayContext, id: string, day: string, done: boolean) {
  const { db, userId, dayDate, now } = context;
  if (day === dayDate) return checkHabit(context, id, done, {});
  if (day > dayDate) throw new RuleError(t("Этот день ещё не наступил"), 422);
  if (day < addDays(dayDate, -MARK_DAYS)) throw new RuleError(t("Слишком давний день"), 422);
  const habit = await ownHabit(context, id);
  const schedule = scheduleOf(habit);
  if (done && !isHabitDay(schedule, day)) {
    throw new RuleError(t("В этот день у привычки выходной"), 409);
  }
  const key = { user_id: userId, habit_id: id, day_date: day };
  unwrap(
    done
      ? await db
          .from("habit_logs")
          .upsert(
            { ...key, done_at: now.toISOString() },
            { onConflict: "habit_id,day_date", ignoreDuplicates: true },
          )
      : await db.from("habit_logs").delete().match(key),
  );
  await recountStreak(context, id, schedule, done);
}

/** Стрик закрытых дней заново по отметкам. Сегодняшняя прибавится сама, когда день закроется. */
async function recountStreak(
  { db, userId, dayDate }: TodayContext,
  id: string,
  schedule: Schedule,
  added: boolean,
) {
  const [logs, sick, grace, streaks] = await Promise.all([
    db
      .from("habit_logs")
      .select("day_date")
      .match({ habit_id: id, user_id: userId })
      .lt("day_date", dayDate),
    db.from("days").select("day_date").match({ user_id: userId, mode: "sick" }),
    db.from("grace_days").select("day_date").match({ user_id: userId, used_for: "habit" }),
    db
      .from("streaks")
      .select("current, best")
      .match({ user_id: userId, kind: "habit", habit_id: id }),
  ]);
  const days = (unwrap(logs) ?? []).map((row) => row.day_date);
  const frozen = new Set(
    [...(unwrap(sick) ?? []), ...(unwrap(grace) ?? [])].map((row) => row.day_date),
  );
  const last = days.toSorted().at(-1) ?? null;
  const yesterday = addDays(dayDate, -1);
  const run = runUntil(days, yesterday, schedule, frozen);
  const old = unwrap(streaks)?.[0] ?? { current: 0, best: 0 };
  // Отметка стрик не уменьшает, а снятая не увеличивает: раньше у привычки могли быть другие дни.
  const current = added ? Math.max(old.current, run) : Math.min(old.current, run);
  const longest = last ? habitStats(days, yesterday, last, schedule).bestRun : 0;
  const best =
    added || old.best > old.current ? Math.max(old.best, current) : Math.max(longest, current);
  unwrap(
    await db
      .from("streaks")
      .upsert(
        { user_id: userId, kind: "habit", habit_id: id, current, best, last_day: last },
        { onConflict: "user_id,kind,habit_id" },
      ),
  );
}

/** Отметки всех привычек с from до to включительно. */
export async function loadMarks(
  { db, userId }: TodayContext,
  from: string,
  to: string,
): Promise<HabitMarks> {
  const logs =
    unwrap(
      await db
        .from("habit_logs")
        .select("habit_id, day_date")
        .eq("user_id", userId)
        .gte("day_date", from)
        .lte("day_date", to),
    ) ?? [];
  const marks: HabitMarks = {};
  for (const { habit_id, day_date } of logs) (marks[habit_id] ??= []).push(day_date);
  return marks;
}

/** Дни с отметкой по привычкам. */
export type HabitMarks = Record<string, string[]>;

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
}

async function ownHabit({ db, userId }: TodayContext, id: string) {
  const habit = unwrap(
    await db.from("habits").select().match({ id, user_id: userId }).maybeSingle(),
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
  const days = (unwrap(logs) ?? []).map(({ day_date }) => day_date).toSorted();
  const created = dayDateAt(
    new Date(habit.restarted_at ?? habit.created_at),
    timeZone,
    zonedClock(closesAt, timeZone),
  );
  return {
    id,
    name: habit.name,
    active: habit.active,
    // Отметили день раньше, чем завели, — отсчёт идёт с него.
    since: days[0] < created ? days[0] : created,
    days,
    best: unwrap(streak)?.[0]?.best ?? 0,
  };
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
