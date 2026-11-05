import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { DayMode } from "@/lib/rules/gate";
import { dayDateAt, isWeekend, zonedInstant } from "@/lib/rules/time";
import { createAdminClient } from "@/lib/supabase/admin";

export function unwrap<T>({ data, error }: { data: T; error: PostgrestError | null }): T {
  if (error) throw error;
  return data;
}

/** Всё, что нужно правилам: серверное время, логический день и настройки. */
export async function loadContext(userId: string) {
  const db = createAdminClient();
  const now = new Date();
  const [profileResult, settingsResult] = await Promise.all([
    db.from("profiles").select("timezone, day_close_time").eq("user_id", userId).single(),
    db.from("settings").select().eq("user_id", userId).single(),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (settingsResult.error) throw settingsResult.error;

  const { timezone: timeZone, day_close_time } = profileResult.data;
  const settings = settingsResult.data;
  const dayDate = dayDateAt(now, timeZone, day_close_time);
  const mode: DayMode = isWeekend(dayDate) ? "weekend" : "normal";

  return {
    db,
    userId,
    now,
    timeZone,
    settings,
    dayDate,
    mode,
    tasksLockAt: zonedInstant(dayDate, settings.tasks_lock_time, timeZone),
  };
}

export type TodayContext = Awaited<ReturnType<typeof loadContext>>;
