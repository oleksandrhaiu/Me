import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { RECORD_DAYS } from "@/lib/rules/focus-record";
import {
  durationMinutes,
  earlierWake,
  laterBed,
  nightTimes,
  sleepMark,
  sleepStatus,
  type SleepKind,
} from "@/lib/rules/sleep";
import { readSchedule, scheduleSettings, type SleepSchedule } from "@/lib/rules/schedule";
import { assertWindows } from "@/lib/rules/settings";
import { readPlan, readyForStep, stepSchedule, type SleepPlan } from "@/lib/rules/sleep-plan";
import { addDays, isWeekend, zonedClock } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { checkSleepHabits } from "./habits";

/** Ночь записали вручную: она в истории, но не засчитана. */
export const MANUAL = "manual";

/** Ставит график и план. Состояние дня после этого считается уже по новому графику. */
export async function saveSchedule(
  context: TodayContext,
  schedule: SleepSchedule,
  plan: SleepPlan,
) {
  const windows = scheduleSettings(schedule);
  const closeTime = zonedClock(context.closesAt, context.timeZone);
  assertWindows(windows, closeTime);
  // К цели график придёт сам, поэтому и она должна помещаться в день.
  if (plan.target) assertWindows(scheduleSettings({ ...schedule, ...plan.target }), closeTime);
  const changes = {
    ...windows,
    sleep_tuned: true,
    sleep_plan: JSON.parse(JSON.stringify(plan)),
    updated_at: context.now.toISOString(),
  };
  unwrap(await context.db.from("settings").update(changes).eq("user_id", context.userId));
  context.settings = { ...context.settings, ...changes };
}

/** Ночь по графику засчитана: следующая ближе к цели на один шаг. */
async function stepAfterNight(context: TodayContext, bedtime: string) {
  const { settings, timeZone, dayDate } = context;
  const plan = readPlan(settings.sleep_plan);
  if (!plan.target) return;
  const schedule = readSchedule(settings);
  const planned = (isWeekend(dayDate) ? schedule.weekend : schedule.weekday).bed;
  if (!readyForStep(zonedClock(new Date(bedtime), timeZone).slice(0, 5), planned)) return;
  const next = stepSchedule(schedule, plan.target);
  try {
    await saveSchedule(context, next.schedule, { ...plan, target: next.target });
  } catch (error) {
    // Закрытие дня с тех пор перенесли, и шаг в него не помещается. Подъём уже отмечен, график прежний.
    if (!(error instanceof RuleError)) throw error;
  }
}

/**
 * Отмечает отбой или подъём серверным временем. Кнопкой можно отметить и с опозданием:
 * время сохранится, но ночь не засчитается. Без kind (команда телефона) вид отметки
 * определяется по открытому окну. Повторный вызов не меняет уже сделанную отметку.
 */
export async function recordSleep(
  context: TodayContext,
  kind: SleepKind | null,
  source: "button" | "shortcut",
): Promise<SleepKind> {
  const { db, userId, now, timeZone, settings, dayDate } = context;

  const logs =
    unwrap(
      await db
        .from("sleep_logs")
        .select()
        .eq("user_id", userId)
        .in("day_date", [dayDate, addDays(dayDate, 1)]),
    ) ?? [];
  const kinds: SleepKind[] = kind ? [kind] : ["wake", "bed"];
  const marks = kinds.map((item) => ({
    kind: item,
    ...sleepMark(item, dayDate, logs, settings, timeZone, now),
  }));
  const mark =
    marks.find(({ state }) => state === "open") ??
    marks.find(({ state }) => kind !== null && state === "late");
  if (!mark) {
    const repeated = marks.find(
      ({ state, opensAt, closesAt }) => state === "done" && opensAt <= now && now < closesAt,
    );
    if (repeated) return repeated.kind;
    const upcoming = marks.find(({ opensAt }) => now < opensAt);
    throw new RuleError(t("Сейчас не время для этой отметки"), 409, {
      opensAt: upcoming?.opensAt.toISOString() ?? null,
    });
  }

  const key = { user_id: userId, day_date: mark.dayDate };
  const late = mark.state === "late";
  const log = logs.find((item) => item.day_date === mark.dayDate);

  if (!log) {
    // Подъём без отбоя записываем, но сон всё равно провален.
    const failed = late || mark.kind === "wake";
    unwrap(
      await db.from("sleep_logs").upsert(
        {
          ...key,
          [mark.kind === "bed" ? "bedtime_at" : "wake_at"]: now.toISOString(),
          source,
          ...(failed && { status: "failed" }),
        },
        { onConflict: "user_id,day_date", ignoreDuplicates: true },
      ),
    );
  } else if (mark.kind === "wake" && log.bedtime_at) {
    unwrap(
      await db
        .from("sleep_logs")
        .update({
          wake_at: now.toISOString(),
          status: late || log.status === "failed" ? "failed" : "ok",
          duration_minutes: durationMinutes(new Date(log.bedtime_at), now),
        })
        .match(key)
        .is("wake_at", null),
    );
  }
  // Встал вовремя — привычки вроде «Проснуться в 8» отмечаются сами, а если и лёг вовремя —
  // ещё и режим сна.
  if (mark.kind === "wake" && !late) {
    const inTime = Boolean(log?.bedtime_at) && log?.status !== "failed";
    await checkSleepHabits(context, inTime);
    if (inTime) await stepAfterNight(context, log!.bedtime_at!);
  }
  return mark.kind;
}

/**
 * Встал раньше, чем отметился, — например, спешил на автобус. Подъём этой ночи переносится на
 * указанное время (ЧЧ:ММ), и ночь засчитывается по нему, если оно в окне и отбой был вовремя.
 */
export async function fixWake(context: TodayContext, time: string) {
  const { db, userId, dayDate, settings, timeZone } = context;
  const key = { user_id: userId, day_date: dayDate };
  const log = unwrap(await db.from("sleep_logs").select().match(key).maybeSingle());
  // Записанную вручную ночь так не засчитать: её отбой и подъём не отмечали.
  if (!log?.wake_at || log.source === MANUAL) throw new RuleError(t("Сначала отметь подъём"), 409);
  const fixed = earlierWake(log, time, settings, timeZone);
  if (!fixed) throw new RuleError(t("Время — раньше отметки и позже отбоя"), 422);
  unwrap(
    await db
      .from("sleep_logs")
      .update({
        wake_at: fixed.wakeAt.toISOString(),
        status: fixed.status,
        duration_minutes: fixed.duration,
      })
      .match(key),
  );
  // Подъём вовремя — привычки сна отмечаются сами, как при обычной отметке.
  if (fixed.onTime) await checkSleepHabits(context, fixed.status === "ok");
  // Если ночь засчиталась только сейчас, шаг к цели ещё не сделан.
  if (fixed.status === "ok" && log.status !== "ok" && log.bedtime_at) {
    await stepAfterNight(context, log.bedtime_at);
  }
}

/**
 * Отметил отбой, но не уснул: { time } — когда лёг на самом деле. Правится ночь, которая идёт
 * сейчас, а если её ещё нет — та, что закончилась сегодня.
 */
export async function fixBed(context: TodayContext, time: string) {
  const { db, userId, dayDate, timeZone, now } = context;
  const logs =
    unwrap(
      await db
        .from("sleep_logs")
        .select()
        .eq("user_id", userId)
        .in("day_date", [dayDate, addDays(dayDate, 1)])
        .not("bedtime_at", "is", null)
        .order("day_date", { ascending: false }),
    ) ?? [];
  const log = logs[0];
  if (!log || log.source === MANUAL) throw new RuleError(t("Сначала отметь отбой"), 409);
  const fixed = laterBed(log, time, timeZone, now);
  if (!fixed) throw new RuleError(t("Время — позже отметки, но не в будущем"), 422);
  unwrap(
    await db
      .from("sleep_logs")
      .update({
        bedtime_at: fixed.bedtime.toISOString(),
        bed_marked_at: fixed.markedAt,
        duration_minutes: fixed.duration,
      })
      .match({ user_id: userId, day_date: log.day_date }),
  );
}

/** Записать или поправить можно только незасчитанную ночь за последнюю неделю. */
async function findMissed({ db, userId, dayDate, settings, timeZone, now }: TodayContext, day: string) {
  if (day < addDays(dayDate, -RECORD_DAYS)) {
    throw new RuleError(t("Записать можно только за последнюю неделю"), 422);
  }
  const key = { user_id: userId, day_date: day };
  const log = unwrap(await db.from("sleep_logs").select().match(key).maybeSingle());
  // Пока эту ночь ещё можно отметить кнопкой, вручную её не пишут.
  if (sleepStatus(day, log ?? undefined, settings, timeZone, now) !== "failed") {
    throw new RuleError(t("Эту ночь вручную не записать"), 409);
  }
  return { key, log };
}

/**
 * Ночь, которую забыли отметить: попадает в историю и средние, но не засчитывается, поэтому ни
 * игр, ни стрика, ни привычек сна не меняет.
 */
export async function recordNight(
  context: TodayContext,
  day: string,
  bed: unknown,
  wake: unknown,
) {
  const { key } = await findMissed(context, day);
  const times = nightTimes(day, bed, wake, context.timeZone, context.now);
  unwrap(
    await context.db.from("sleep_logs").upsert(
      {
        ...key,
        bedtime_at: times.bedtime.toISOString(),
        wake_at: times.wake.toISOString(),
        bed_marked_at: null,
        duration_minutes: times.duration,
        source: MANUAL,
        status: "failed",
      },
      { onConflict: "user_id,day_date" },
    ),
  );
}

export async function deleteNight(context: TodayContext, day: string) {
  const { key, log } = await findMissed(context, day);
  if (log?.source !== MANUAL) throw new RuleError(t("Запись не найдена"), 404);
  unwrap(await context.db.from("sleep_logs").delete().match({ ...key, source: MANUAL }));
}
