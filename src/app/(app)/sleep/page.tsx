import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Screen } from "@/components/shell/screen";
import { Nights } from "@/components/sleep/nights";
import { SleepHero } from "@/components/sleep/sleep-hero";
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

  return (
    <Screen title="Сон">
      <SleepHero />
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-12 lg:grid-cols-2">
        <Nights
          nights={(logs ?? []).map((log) => toNight(log, timeZone))}
          goalMinutes={schedule.goalMinutes}
          today={dayDate}
        />
        <SleepPlan
          schedule={schedule}
          // Ближайший отбой относится к завтрашнему утру.
          isWeekend={isWeekend(addDays(dayDate, 1))}
          tuned={settings.sleep_tuned}
        />
      </div>
    </Screen>
  );
}
