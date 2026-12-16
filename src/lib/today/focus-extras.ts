import "server-only";
import { RuleError } from "@/lib/rules/error";
import { recordStart, trimSeconds } from "@/lib/rules/focus-record";
import { zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";

const MAX_PRESETS = 20;
const MAX_RECORDS = 50;

interface Entry {
  title: string;
  minutes: number;
}

export async function addPreset({ db, userId }: TodayContext, id: string | undefined, entry: Entry) {
  const { count, error } = await db
    .from("focus_presets")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) >= MAX_PRESETS) throw new RuleError(`Не больше ${MAX_PRESETS} таймеров`);
  unwrap(await db.from("focus_presets").insert({ id, user_id: userId, ...entry }));
}

export async function updatePreset({ db, userId }: TodayContext, id: string, entry: Entry) {
  unwrap(await db.from("focus_presets").update(entry).match({ id, user_id: userId }));
}

export async function deletePreset({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("focus_presets").delete().match({ id, user_id: userId }));
}

const recordTimes = (context: TodayContext, start: unknown, minutes: number) => {
  const { dayDate, closesAt, timeZone, now } = context;
  const closeTime = zonedClock(closesAt, timeZone);
  const startedAt = recordStart(start, minutes, { dayDate, closeTime, timeZone, now });
  return {
    started_at: startedAt.toISOString(),
    ended_at: new Date(startedAt.getTime() + minutes * 60_000).toISOString(),
    active_seconds: minutes * 60,
  };
};

/** Запись вручную остаётся в истории, но очков и доступа к играм не даёт. */
export async function addRecord(
  context: TodayContext,
  id: string | undefined,
  { title, minutes }: Entry,
  start: unknown,
) {
  const { db, userId, dayDate } = context;
  const { count, error } = await db
    .from("focus_sessions")
    .select("*", { count: "exact", head: true })
    .match({ user_id: userId, day_date: dayDate, manual: true });
  if (error) throw error;
  if ((count ?? 0) >= MAX_RECORDS) throw new RuleError("Слишком много записей за день");
  unwrap(
    await db.from("focus_sessions").insert({
      id,
      user_id: userId,
      day_date: dayDate,
      title,
      manual: true,
      ...recordTimes(context, start, minutes),
    }),
  );
}

// Прошлые дни закрыты, идущий таймер правится кнопками.
async function findRecord({ db, userId, dayDate }: TodayContext, id: string) {
  const record = unwrap(
    await db
      .from("focus_sessions")
      .select()
      .match({ id, user_id: userId, day_date: dayDate })
      .not("ended_at", "is", null)
      .maybeSingle(),
  );
  if (!record) throw new RuleError("Запись не найдена", 404);
  return record;
}

export async function updateRecord(
  context: TodayContext,
  id: string,
  { title, minutes }: Entry,
  start: unknown,
) {
  const record = await findRecord(context, id);
  const times = record.manual
    ? recordTimes(context, start, minutes)
    : { active_seconds: trimSeconds(record.active_seconds, minutes) };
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
