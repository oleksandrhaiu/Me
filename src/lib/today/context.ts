import { t } from "@/lib/i18n";
import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { RuleError } from "@/lib/rules/error";
import { addDays, currentDay, dayClosesAt, dayDateAt } from "@/lib/rules/time";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";
import { closePastDay } from "./close";

export function unwrap<T>({ data, error }: { data: T; error: PostgrestError | null }): T {
  if (error) throw error;
  return data;
}

export interface TodayContext {
  db: ReturnType<typeof createAdminClient>;
  userId: string;
  now: Date;
  timeZone: string;
  settings: Tables<"settings">;
  dayDate: string;
  closesAt: Date;
}

/**
 * Всё, что нужно правилам: серверное время, логический день и настройки.
 * Прошедшие дни к этому моменту уже закрыты, а задачи перенесены. Обычно это делает
 * планировщик в полночь, но если он молчал, день закроет первое же обращение.
 */
export async function loadContext(userId: string): Promise<TodayContext> {
  const db = createAdminClient();
  const now = new Date();
  const [profileResult, settingsResult, closedResult] = await Promise.all([
    db
      .from("profiles")
      .select("timezone, day_close_time, created_at")
      .eq("user_id", userId)
      .maybeSingle(),
    db.from("settings").select().eq("user_id", userId).maybeSingle(),
    db
      .from("days")
      .select("day_date")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .order("day_date", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (settingsResult.error) throw settingsResult.error;
  // Токен ещё действует, а аккаунт уже удалён на другом устройстве.
  if (!profileResult.data || !settingsResult.data) throw new RuleError(t("Нужно войти"), 401);

  const { timezone: timeZone, day_close_time: closeTime, created_at } = profileResult.data;
  const settings = settingsResult.data;
  const lastClosed = unwrap(closedResult)?.day_date ?? null;
  const today = currentDay(now, timeZone, closeTime, lastClosed);

  const contextFor = (dayDate: string): TodayContext => ({
    db,
    userId,
    now,
    timeZone,
    settings,
    dayDate,
    closesAt: dayClosesAt(dayDate, timeZone, closeTime),
  });

  let day = lastClosed
    ? addDays(lastClosed, 1)
    : dayDateAt(new Date(created_at), timeZone, closeTime);
  if (day < today) {
    unwrap(
      await db.rpc("finish_game_session", {
        p_user_id: userId,
        p_now: now.toISOString(),
        p_manual: false,
      }),
    );
  }
  for (; day < today; day = addDays(day, 1)) await closePastDay(contextFor(day));

  return contextFor(today);
}

/** Когда и для какого дня отметка сделана на устройстве, если оно было без сети. */
export interface OfflineStamp {
  dayDate?: string;
  clientAt?: string;
}

/** Отметка, дошедшая после закрытия своего дня, не должна попасть в новый. */
export function assertSameDay(context: TodayContext, { dayDate }: OfflineStamp) {
  if (dayDate !== undefined && dayDate !== context.dayDate) {
    throw new RuleError(t("Отметка не засчитана: тот день уже закрыт"));
  }
}
