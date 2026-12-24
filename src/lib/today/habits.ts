import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import {
  daysBetween,
  dueOf,
  isDue,
  isPeriod,
  MAX_START_DAYS,
  type Period,
  type Schedule,
  sinceOf,
  timesOf,
} from "@/lib/rules/habit-days";
import { habitStats, runUntil } from "@/lib/rules/habit-stats";
import { SKIPS_PER_MONTH, skipsLeft, weekRuns } from "@/lib/rules/habit-week";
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

/** Даты из запроса: начало рядом с сегодняшним днём, срок не раньше него. */
function assertDates({ dayDate }: TodayContext, period: Period, moved: boolean) {
  const { starts } = period;
  if (moved && starts && Math.abs(daysBetween(dayDate, starts)) > MAX_START_DAYS) {
    throw new RuleError(t("Начало — не дальше года от сегодня"), 422);
  }
  if (!isPeriod(period)) throw new RuleError(t("Срок не сходится с датой начала"), 422);
}

/** Почему привычку нельзя отметить в этот день. null — можно. */
function notDue(habit: Parameters<typeof dueOf>[0], day: string, today: string): string | null {
  const due = dueOf(habit);
  if (isDue(due, day)) return null;
  if (due.starts && day < due.starts) return t("В этот день привычка ещё не началась");
  if (due.ends && day > due.ends) return t("Срок привычки уже закончился");
  return day === today ? t("Сегодня у привычки выходной") : t("В этот день у привычки выходной");
}

export async function addHabit(
  context: TodayContext,
  id: string | undefined,
  {
    name = "",
    emoji = null,
    color = null,
    part = null,
    goal = null,
    unit = null,
    step = 1,
    weekdays = null,
    link = null,
    reminds = [],
    starts = null,
    ends = null,
  }: HabitPatch,
) {
  const { db, userId } = context;
  assertDates(context, { starts, ends }, true);
  unwrap(
    await db.from("habits").insert({
      id,
      user_id: userId,
      name,
      emoji,
      color,
      part,
      goal,
      unit,
      step,
      link,
      ...scheduleColumns(weekdays),
      remind_times: reminds,
      starts_on: starts,
      ends_on: ends,
    }),
  );
}

/** Меняет то, что пришло: название, расписание, даты, напоминание, связь со сном. */
export async function updateHabit(
  context: TodayContext,
  id: string,
  { name, emoji, color, part, goal, unit, step, weekdays, link, reminds, starts, ends }: HabitPatch,
) {
  const habit = await ownHabit(context, id);
  if (starts !== undefined || ends !== undefined) {
    const next = {
      starts: starts === undefined ? habit.starts_on : starts,
      ends: ends === undefined ? habit.ends_on : ends,
    };
    assertDates(context, next, starts !== undefined);
  }
  unwrap(
    await context.db
      .from("habits")
      .update({
        ...(name !== undefined && { name }),
        ...(emoji !== undefined && { emoji }),
        ...(color !== undefined && { color }),
        ...(part !== undefined && { part }),
        ...(goal !== undefined && { goal }),
        ...(unit !== undefined && { unit }),
        ...(step !== undefined && { step }),
        ...(link !== undefined && { link }),
        ...(reminds !== undefined && { remind_times: reminds, remind_at: null }),
        ...(starts !== undefined && { starts_on: starts }),
        ...(ends !== undefined && { ends_on: ends }),
        ...(weekdays !== undefined && scheduleColumns(weekdays, Boolean(habit.schedule))),
      })
      .match({ id, user_id: context.userId }),
  );
  if (goal && goal !== habit.goal) await recheckGoal(context, id, goal);
  // Недели сменились днями или наоборот: прежнее число значило другое, стрик считаем заново.
  if (weekdays !== undefined && timesOf(weekdays) !== timesOf(dueOf(habit).weekdays)) {
    await recountStreak(context, await ownHabit(context, id), "all");
  }
}

/** Цель сменили посреди дня: набранное сегодня сверяем с новой. */
async function recheckGoal({ db, userId, dayDate, now }: TodayContext, id: string, goal: number) {
  const key = { user_id: userId, habit_id: id, day_date: dayDate };
  const saved = unwrap(await db.from("habit_amounts").select("amount").match(key).maybeSingle());
  if (saved) await saveLog(db, key, saved.amount >= goal, { done_at: now.toISOString() });
}

/** Больничный и поблажки для привычек: в эти дни стрик ждёт. */
export async function forgivenDays(
  { db, userId }: TodayContext,
  from: string,
  to: string,
): Promise<string[]> {
  const [sick, grace] = await Promise.all([
    db
      .from("days")
      .select("day_date")
      .match({ user_id: userId, mode: "sick" })
      .gte("day_date", from)
      .lte("day_date", to),
    db
      .from("grace_days")
      .select("day_date")
      .match({ user_id: userId, used_for: "habit" })
      .gte("day_date", from)
      .lte("day_date", to),
  ]);
  return [...(unwrap(sick) ?? []), ...(unwrap(grace) ?? [])].map((row) => row.day_date);
}

/** Пропустить сегодня или передумать: стрик не сгорает и не растёт. */
export async function skipHabit(context: TodayContext, id: string, skipped: boolean) {
  const { db, userId, dayDate } = context;
  const key = { user_id: userId, habit_id: id, day_date: dayDate };
  if (!skipped) return dropSkips(db, [key]);
  const habit = await ownHabit(context, id);
  const reason = notDue(habit, dayDate, dayDate);
  if (reason) throw new RuleError(reason, 409);
  const [log, skips] = await Promise.all([
    db.from("habit_logs").select("id").match(key).maybeSingle(),
    db
      .from("habit_skips")
      .select("day_date")
      .match({ user_id: userId, habit_id: id })
      .gte("day_date", `${dayDate.slice(0, 7)}-01`),
  ]);
  if (unwrap(log)) throw new RuleError(t("Сегодня уже отмечено"), 409);
  const used = (unwrap(skips) ?? []).map((row) => row.day_date);
  if (skipsLeft(used, dayDate) <= 0) {
    throw new RuleError(t("Пропустить можно {0} раза в месяц", SKIPS_PER_MONTH), 409);
  }
  unwrap(
    await db
      .from("habit_skips")
      .upsert(key, { onConflict: "habit_id,day_date", ignoreDuplicates: true }),
  );
}

/** Отметил — значит, не пропустил: пропуск возвращается. */
async function dropSkips(db: TodayContext["db"], keys: DayKey[]) {
  const [{ user_id, day_date }] = keys;
  unwrap(
    await db
      .from("habit_skips")
      .delete()
      .match({ user_id, day_date })
      .in(
        "habit_id",
        keys.map((key) => key.habit_id),
      ),
  );
}

type DayKey = { user_id: string; habit_id: string; day_date: string };

/** Отметка дня: есть строка — засчитан. */
async function saveLog(
  db: TodayContext["db"],
  key: DayKey,
  done: boolean,
  at: { done_at: string; client_done_at?: string | null },
) {
  unwrap(
    done
      ? await db
          .from("habit_logs")
          .upsert({ ...key, ...at }, { onConflict: "habit_id,day_date", ignoreDuplicates: true })
      : await db.from("habit_logs").delete().match(key),
  );
}

/** Набранное за день. Ноль строки не оставляет. */
async function saveAmount(db: TodayContext["db"], key: DayKey, amount: number) {
  unwrap(
    amount > 0
      ? await db
          .from("habit_amounts")
          .upsert({ ...key, amount }, { onConflict: "habit_id,day_date" })
      : await db.from("habit_amounts").delete().match(key),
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
  const due = habits.filter((habit) => isDue(dueOf(habit), dayDate));
  if (!due.length) return;
  const keys = due.map(({ id }) => ({ user_id: userId, habit_id: id, day_date: dayDate }));
  unwrap(
    await db.from("habit_logs").upsert(
      keys.map((key) => ({ ...key, done_at: now.toISOString() })),
      { onConflict: "habit_id,day_date", ignoreDuplicates: true },
    ),
  );
  await dropSkips(db, keys);
}

/** Отметка за сегодня: целиком (done) или числом (amount). Число засчитывает день, когда набрана вся цель. */
export async function checkHabit(
  context: TodayContext,
  id: string,
  mark: { done: boolean } | { amount: number },
  stamp: OfflineStamp,
) {
  assertSameDay(context, stamp);
  const { db, userId, dayDate, now } = context;
  const key = { user_id: userId, habit_id: id, day_date: dayDate };
  const habit = unwrap(
    await db.from("habits").select().match({ id, user_id: userId, active: true }).maybeSingle(),
  );
  // Снять отметку можно всегда, и у привычки, которую уже убрали.
  const clear = "done" in mark ? !mark.done : mark.amount === 0;
  if (!clear) {
    if (!habit) throw new RuleError(t("Привычка не найдена"), 404);
    const reason = notDue(habit, dayDate, dayDate);
    if (reason) throw new RuleError(reason, 409);
    await dropSkips(db, [key]);
  }
  const goal = habit?.goal ?? null;
  // Цель убрали, а число ещё шло с другого устройства: любое больше нуля — отметка.
  const amount = "amount" in mark ? mark.amount : mark.done ? (goal ?? 1) : 0;
  if (goal || clear) await saveAmount(db, key, amount);
  await saveLog(db, key, amount >= (goal ?? 1), {
    done_at: now.toISOString(),
    client_done_at: stamp.clientAt ?? null,
  });
}

/**
 * Отметка за прошлый день, у цели — сразу вся: история и стрик меняются, а очки и бонус закрытого дня — нет.
 */
export async function markHabitDay(context: TodayContext, id: string, day: string, done: boolean) {
  const { db, userId, dayDate, now } = context;
  if (day === dayDate) return checkHabit(context, id, { done }, {});
  if (day > dayDate) throw new RuleError(t("Этот день ещё не наступил"), 422);
  if (day < addDays(dayDate, -MARK_DAYS)) throw new RuleError(t("Слишком давний день"), 422);
  const habit = await ownHabit(context, id);
  const reason = done && notDue(habit, day, dayDate);
  if (reason) throw new RuleError(reason, 409);
  const key = { user_id: userId, habit_id: id, day_date: day };
  if (habit.goal || !done) await saveAmount(db, key, done ? (habit.goal ?? 1) : 0);
  await saveLog(db, key, done, { done_at: now.toISOString() });
  if (done) await dropSkips(db, [key]);
  await recountStreak(context, habit, done ? "added" : "removed");
}

/** Стрик закрытых дней заново по отметкам. Сегодняшняя прибавится сама, когда день закроется. */
async function recountStreak(
  context: TodayContext,
  habit: Awaited<ReturnType<typeof ownHabit>>,
  /** all — сменилось само расписание, прежние числа не в счёт. */
  change: "added" | "removed" | "all",
) {
  const { db, userId, dayDate, timeZone, closesAt } = context;
  const { id } = habit;
  const { weekdays, ...period } = dueOf(habit);
  const [logs, skips, forgiven, streaks] = await Promise.all([
    db
      .from("habit_logs")
      .select("day_date")
      .match({ habit_id: id, user_id: userId })
      .lt("day_date", dayDate),
    db.from("habit_skips").select("day_date").match({ habit_id: id, user_id: userId }),
    forgivenDays(context, "2000-01-01", dayDate),
    db
      .from("streaks")
      .select("current, best")
      .match({ user_id: userId, kind: "habit", habit_id: id }),
  ]);
  const days = (unwrap(logs) ?? []).map((row) => row.day_date);
  const frozen = new Set([...(unwrap(skips) ?? []).map((row) => row.day_date), ...forgiven]);
  const last = days.toSorted().at(-1) ?? null;
  const yesterday = addDays(dayDate, -1);
  const times = timesOf(weekdays);
  const since = sinceOf(
    habit.starts_on,
    dayDateAt(
      new Date(habit.restarted_at ?? habit.created_at),
      timeZone,
      zonedClock(closesAt, timeZone),
    ),
  );
  const run =
    times === null
      ? runUntil(days, yesterday, weekdays, frozen, period)
      : weekRuns(days, yesterday, times, frozen, { starts: since, ends: habit.ends_on }).run;
  const old = unwrap(streaks)?.[0] ?? { current: 0, best: 0 };
  // Отметка стрик не уменьшает, а снятая не увеличивает: раньше у привычки могли быть другие дни.
  const current =
    change === "all" || times !== null
      ? run
      : change === "added"
        ? Math.max(old.current, run)
        : Math.min(old.current, run);
  const longest = last
    ? habitStats(days, yesterday, times === null ? last : since, weekdays, period, frozen).bestRun
    : 0;
  const keep = change === "added" || (change === "removed" && old.best > old.current);
  const best = Math.max(keep ? old.best : longest, current);
  unwrap(
    await db
      .from("streaks")
      .upsert(
        { user_id: userId, kind: "habit", habit_id: id, current, best, last_day: last },
        { onConflict: "user_id,kind,habit_id" },
      ),
  );
}

/** Заметка к дню, отмечен он или нет. Пустая — убрать. Стрик и очки не меняет. */
export async function noteHabitDay(context: TodayContext, id: string, day: string, note: string) {
  const { db, userId, dayDate } = context;
  if (day < addDays(dayDate, -MARK_DAYS)) throw new RuleError(t("Слишком давний день"), 422);
  await ownHabit(context, id);
  const key = { user_id: userId, habit_id: id, day_date: day };
  unwrap(
    note
      ? await db.from("habit_notes").upsert({ ...key, note }, { onConflict: "habit_id,day_date" })
      : await db.from("habit_notes").delete().match(key),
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
  /** С какого дня считать привычку. */
  since: string;
  /** Дни с отметкой. */
  days: string[];
  /** Заметки по дням. */
  notes: Record<string, string>;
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
  const [logs, notes, streak] = await Promise.all([
    db.from("habit_logs").select("day_date").match({ habit_id: id, user_id: userId }),
    db.from("habit_notes").select("day_date, note").match({ habit_id: id, user_id: userId }),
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
    since: sinceOf(habit.starts_on, created, days[0]),
    days,
    notes: Object.fromEntries((unwrap(notes) ?? []).map((row) => [row.day_date, row.note])),
    best: unwrap(streak)?.[0]?.best ?? 0,
  };
}

/**
 * Начать заново: история отметок, стрик и рекорд стираются. Привычка остаётся в списке, а начало и срок той же
 * длины отсчитываются от сегодня.
 */
export async function resetHabit(context: TodayContext, id: string) {
  const { db, userId, dayDate } = context;
  const { starts_on: starts, ends_on: ends } = await ownHabit(context, id);
  const again = starts && starts < dayDate;
  unwrap(await db.from("habit_logs").delete().match({ habit_id: id, user_id: userId }));
  unwrap(await db.from("habit_amounts").delete().match({ habit_id: id, user_id: userId }));
  unwrap(await db.from("habit_skips").delete().match({ habit_id: id, user_id: userId }));
  unwrap(await db.from("habit_notes").delete().match({ habit_id: id, user_id: userId }));
  unwrap(await db.from("streaks").delete().match({ user_id: userId, kind: "habit", habit_id: id }));
  unwrap(
    await db
      .from("habits")
      .update({
        restarted_at: context.now.toISOString(),
        ...(again && {
          starts_on: dayDate,
          ends_on: ends && addDays(dayDate, daysBetween(starts, ends)),
        }),
      })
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
        .select("id, name, emoji")
        .match({ user_id: userId, active: false })
        .order("created_at", { ascending: false }),
    ) ?? []
  );
}
