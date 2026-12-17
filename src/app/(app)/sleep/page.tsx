import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HERO_GRID } from "@/components/dial";
import { Screen } from "@/components/shell/screen";
import { Nights } from "@/components/sleep/nights";
import { SleepDial } from "@/components/sleep/sleep-dial";
import { SleepPlan } from "@/components/sleep/sleep-plan";
import { readSchedule, toNight } from "@/lib/rules/schedule";
import { addDays, isWeekend } from "@/lib/rules/time";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

export const metadata: Metadata = { title: "Сон" };

const DAYS = 7;

export default async function SleepPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db, dayDate, settings, timeZone } = await loadContext(userId);
  const logs = unwrap(
    await db
      .from("sleep_logs")
      .select("day_date, bedtime_at, wake_at, duration_minutes")
      .eq("user_id", userId)
      .gt("day_date", addDays(dayDate, -DAYS))
      .lte("day_date", dayDate)
      .order("day_date"),
  );
  const schedule = readSchedule(settings);
  // Ближайший отбой относится к завтрашнему утру.
  const weekendNext = isWeekend(addDays(dayDate, 1));

  return (
    <Screen title="Сон">
      <div className={HERO_GRID}>
        <SleepDial schedule={schedule} isWeekend={weekendNext}>
          <SleepPlan schedule={schedule} isWeekend={weekendNext} tuned={settings.sleep_tuned} />
        </SleepDial>
        <Nights
          nights={(logs ?? []).map((log) => toNight(log, timeZone))}
          schedule={schedule}
          today={dayDate}
        />
      </div>
    </Screen>
  );
}
