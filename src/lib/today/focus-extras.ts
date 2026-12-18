import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { RECORD_DAYS, recordStart, trimSeconds } from "@/lib/rules/focus-record";
import { addDays, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { assertCanFocus } from "./tasks";
import type { FocusRecord } from "./types";

const MAX_PRESETS = 20;
const MAX_RECORDS = 50;

interface Entry {
  title: string;
  minutes: number;
}

export async function addPreset(
  { db, userId }: TodayContext,
  id: string | undefined,
  entry: Entry,
) {
  const { count, error } = await db
    .from("focus_presets")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) >= MAX_PRESETS) throw new RuleError(t("Не больше {0} таймеров", MAX_PRESETS));
  unwrap(await db.from("focus_presets").insert({ id, user_id: userId, ...entry }));
}

export async function updatePreset({ db, userId }: TodayContext, id: string, entry: Entry) {
  unwrap(await db.from("focus_presets").update(entry).match({ id, user_id: userId }));
}

export async function deletePreset({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("focus_presets").delete().match({ id, user_id: userId }));
}

/** Записи для шкалы. Случайные запуски короче минуты в ней только мешают. */
export const toRecords = (
  sessions: {
    id: string;
    taskId: string | null;
    title: string | null;
    taskTitle: string | null;
    startedAt: string;
    seconds: number;
    manual: boolean;
    ended: boolean;
  }[],
): FocusRecord[] =>
  sessions
    .filter(({ ended, seconds }) => ended && seconds >= 60)
    .map(({ id, taskId, title, taskTitle, startedAt, seconds, manual }) => ({
      id,
      taskId,
      title: title ?? taskTitle,
      startedAt,
      minutes: Math.floor(seconds / 60),
      manual,
    }));

const recordTimes = (
  { closesAt, timeZone, now }: TodayContext,
  dayDate: string,
  start: unknown,
  minutes: number,
) => {
  const closeTime = zonedClock(closesAt, timeZone);
  const startedAt = recordStart(start, minutes, { dayDate, closeTime, timeZone, now });
  return {
    started_at: startedAt.toISOString(),
    ended_at: new Date(startedAt.getTime() + minutes * 60_000).toISOString(),
    active_seconds: minutes * 60,
  };
};

/** Дело для записи: своё, не обязательно открытое. На очки запись не влияет. */
async function assertOwnTask({ db, userId }: TodayContext, taskId: string) {
  const task = unwrap(
    await db.from("focus_tasks").select("id").match({ id: taskId, user_id: userId }).maybeSingle(),
  );
  if (!task) throw new RuleError(t("Задача не найдена"), 404);
}

/** Запись вручную остаётся в истории, но очков и доступа к играм не даёт. */
export async function addRecord(
  context: TodayContext,
  id: string | undefined,
  { title, minutes }: Entry,
  start: unknown,
  dayDate: string,
  taskId: string | null,
) {
  const { db, userId } = context;
  if (dayDate < addDays(context.dayDate, -RECORD_DAYS)) {
    throw new RuleError(t("Записать можно только за последнюю неделю"), 422);
  }
  if (taskId) await assertOwnTask(context, taskId);
  const { count, error } = await db
    .from("focus_sessions")
    .select("*", { count: "exact", head: true })
    .match({ user_id: userId, day_date: dayDate, manual: true });
  if (error) throw error;
  if ((count ?? 0) >= MAX_RECORDS) throw new RuleError(t("Слишком много записей за день"));
  unwrap(
    await db.from("focus_sessions").insert({
      id,
      user_id: userId,
      day_date: dayDate,
      task_id: taskId,
      title,
      manual: true,
      ...recordTimes(context, dayDate, start, minutes),
    }),
  );
}

// В прошлых днях правится только записанное вручную: время таймера уже дало очки.
// Идущий таймер правится кнопками.
async function findRecord({ db, userId, dayDate }: TodayContext, id: string) {
  const record = unwrap(
    await db
      .from("focus_sessions")
      .select()
      .match({ id, user_id: userId })
      .gte("day_date", addDays(dayDate, -RECORD_DAYS))
      .not("ended_at", "is", null)
      .maybeSingle(),
  );
  if (!record) throw new RuleError(t("Запись не найдена"), 404);
  if (record.day_date !== dayDate && !record.manual) {
    throw new RuleError(t("Тот день уже закрыт, время таймера не меняется"));
  }
  return record;
}

export async function updateRecord(
  context: TodayContext,
  id: string,
  { title, minutes }: Entry,
  start: unknown,
  /** Пропуск оставляет прежнее дело. Запись таймера бывает только сегодняшней: очки ещё не закрыты. */
  taskId: string | null | undefined,
) {
  const record = await findRecord(context, id);
  if (taskId)
    await (record.manual ? assertOwnTask(context, taskId) : assertCanFocus(context, taskId));
  const times = record.manual
    ? { ...recordTimes(context, record.day_date, start, minutes), task_id: taskId }
    : {
        active_seconds: trimSeconds(record.active_seconds, minutes),
        ...(taskId !== undefined && { task_id: taskId }),
      };
  unwrap(
    await context.db
      .from("focus_sessions")
      .update({ title, ...times })
      .match({ id, user_id: context.userId }),
  );
}

export async function deleteRecord(context: TodayContext, id: string) {
  await findRecord(context, id);
  unwrap(await context.db.from("focus_sessions").delete().match({ id, user_id: context.userId }));
}
