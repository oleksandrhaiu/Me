import "server-only";
import { RuleError } from "@/lib/rules/error";
import { durationMinutes, isOpen, markWindows, type SleepKind } from "@/lib/rules/sleep";
import { unwrap, type TodayContext } from "./context";

/**
 * Отмечает отбой или подъём серверным временем. Без kind вид отметки определяется
 * по открытому окну. Повторный вызов не меняет уже сделанную отметку.
 */
export async function recordSleep(
  context: TodayContext,
  kind: SleepKind | null,
  source: "button" | "shortcut",
): Promise<SleepKind> {
  const { db, userId, now, timeZone, settings, dayDate } = context;

  const windows = markWindows(kind, dayDate, settings, timeZone);
  const window = windows.find((item) => isOpen(item, now));
  if (!window) {
    const upcoming = windows.find((item) => now < item.opensAt);
    throw new RuleError("Сейчас не время для этой отметки", 409, {
      opensAt: upcoming?.opensAt.toISOString() ?? null,
    });
  }

  const key = { user_id: userId, day_date: window.dayDate };
  const keepExisting = { onConflict: "user_id,day_date", ignoreDuplicates: true };

  if (window.kind === "bed") {
    unwrap(
      await db
        .from("sleep_logs")
        .upsert({ ...key, bedtime_at: now.toISOString(), source }, keepExisting),
    );
    return "bed";
  }

  const log = unwrap(await db.from("sleep_logs").select().match(key).maybeSingle());
  if (!log) {
    // Отбой пропущен: подъём записываем, но сон всё равно провален.
    unwrap(
      await db
        .from("sleep_logs")
        .upsert({ ...key, wake_at: now.toISOString(), source, status: "failed" }, keepExisting),
    );
  } else if (log.bedtime_at) {
    unwrap(
      await db
        .from("sleep_logs")
        .update({
          wake_at: now.toISOString(),
          status: "ok",
          duration_minutes: durationMinutes(new Date(log.bedtime_at), now),
        })
        .match(key)
        .is("wake_at", null),
    );
  }
  return "wake";
}
