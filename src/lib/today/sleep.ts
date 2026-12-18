import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { durationMinutes, sleepMark, type SleepKind } from "@/lib/rules/sleep";
import { addDays } from "@/lib/rules/time";
import { unwrap, type TodayContext } from "./context";
import { checkSleepHabits } from "./habits";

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
    await checkSleepHabits(context, Boolean(log?.bedtime_at) && log?.status !== "failed");
  }
  return mark.kind;
}
