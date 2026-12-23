import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { RECORD_DAYS, recordStart } from "@/lib/rules/focus-record";
import { addDays, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { hasGames } from "@/lib/rules/prefs";

const MAX_RECORDS = 20;
/** Сколько раз пробуем списать минуты, если банк в этот миг меняет кто-то ещё. */
const TRIES = 5;

/** Метка записи вручную в motive: причину игры приложение больше не спрашивает. */
export const MANUAL = "record";

interface GameRecord {
  game: string;
  minutes: number;
}

const recordTimes = (
  { closesAt, timeZone, now }: TodayContext,
  dayDate: string,
  start: unknown,
  minutes: number,
) => {
  const closeTime = zonedClock(closesAt, timeZone);
  const startedAt = recordStart(start, minutes, { dayDate, closeTime, timeZone, now });
  return {
    planned_minutes: minutes,
    started_at: startedAt.toISOString(),
    ended_at: new Date(startedAt.getTime() + minutes * 60_000).toISOString(),
    ended_reason: "manual",
  };
};

/**
 * Сыгранное вне таймера входит в сыгранное за день. Выданное растёт вместе с ним: так же считает
 * и start_game_session. Меняем, только если банк остался прежним, иначе читаем его заново.
 */
async function addPlayed({ db }: TodayContext, bankId: string, minutes: number) {
  if (minutes === 0) return;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    const bank = unwrap(
      await db.from("game_bank").select("granted_minutes, used_minutes").eq("id", bankId).single(),
    )!;
    const used = Math.max(0, bank.used_minutes + minutes);
    const changed = unwrap(
      await db
        .from("game_bank")
        .update({
          used_minutes: used,
          granted_minutes: Math.max(used, bank.granted_minutes + minutes),
        })
        .match({ id: bankId, ...bank })
        .select("id"),
    );
    if (changed?.length) return;
  }
  throw new RuleError(t("Не получилось сохранить, попробуй ещё раз"));
}

/** Запись вручную: игра остаётся в истории, а сегодняшняя ещё и тратит доступное время. */
export async function addGameRecord(
  context: TodayContext,
  id: string | undefined,
  { game, minutes }: GameRecord,
  start: unknown,
  dayDate: string,
) {
  const { db, userId } = context;
  if (!hasGames(context.settings.points_mode)) {
    throw new RuleError(t("Игры выключены в настройках"));
  }
  if (dayDate < addDays(context.dayDate, -RECORD_DAYS)) {
    throw new RuleError(t("Записать можно только за последнюю неделю"), 422);
  }
  const times = recordTimes(context, dayDate, start, minutes);
  const key = { user_id: userId, day_date: dayDate, source: "normal" };
  unwrap(
    await db
      .from("game_bank")
      .upsert(
        { ...key, granted_minutes: 0 },
        { onConflict: "user_id,day_date,source", ignoreDuplicates: true },
      ),
  );
  const bank = unwrap(await db.from("game_bank").select("id").match(key).single())!;
  const { count, error } = await db
    .from("game_sessions")
    .select("*", { count: "exact", head: true })
    .match({ user_id: userId, bank_id: bank.id, motive: MANUAL });
  if (error) throw error;
  if ((count ?? 0) >= MAX_RECORDS) throw new RuleError(t("Слишком много записей за день"));
  // Сначала запись: повторный запрос с тем же номером остановится на ней и не спишет минуты дважды.
  unwrap(
    await db
      .from("game_sessions")
      .insert({ id, user_id: userId, bank_id: bank.id, game, motive: MANUAL, ...times }),
  );
  await addPlayed(context, bank.id, minutes);
}

/** Править можно только своё вручную: время таймера измерено. */
async function findRecord({ db, userId, dayDate }: TodayContext, id: string) {
  const record = unwrap(
    await db
      .from("game_sessions")
      .select("bank_id, planned_minutes, game_bank!inner(day_date)")
      .match({ id, user_id: userId, motive: MANUAL })
      .gte("game_bank.day_date", addDays(dayDate, -RECORD_DAYS))
      .maybeSingle(),
  );
  if (!record) throw new RuleError(t("Запись не найдена"), 404);
  return record;
}

export async function updateGameRecord(
  context: TodayContext,
  id: string,
  { game, minutes }: GameRecord,
  start: unknown,
) {
  const record = await findRecord(context, id);
  const times = recordTimes(context, record.game_bank.day_date, start, minutes);
  // Условие на прежнее время: две правки разом не спишут разницу дважды.
  const changed = unwrap(
    await context.db
      .from("game_sessions")
      .update({ game, ...times })
      .match({ id, user_id: context.userId, planned_minutes: record.planned_minutes })
      .select("id"),
  );
  if (changed?.length) await addPlayed(context, record.bank_id, minutes - record.planned_minutes);
}

export async function deleteGameRecord(context: TodayContext, id: string) {
  const record = await findRecord(context, id);
  const removed = unwrap(
    await context.db
      .from("game_sessions")
      .delete()
      .match({ id, user_id: context.userId, planned_minutes: record.planned_minutes })
      .select("id"),
  );
  if (removed?.length) await addPlayed(context, record.bank_id, -record.planned_minutes);
}
