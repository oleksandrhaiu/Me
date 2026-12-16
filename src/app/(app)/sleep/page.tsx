import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Screen } from "@/components/shell/screen";
import { Nights } from "@/components/sleep/nights";
import { SleepNow } from "@/components/sleep/sleep-now";
import { SleepPlan } from "@/components/sleep/sleep-plan";
import { ModePanel } from "@/components/today/mode-panel";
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
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-6">
          <SleepNow />
          <Nights
            nights={(logs ?? []).map((log) => toNight(log, timeZone))}
            schedule={schedule}
            today={dayDate}
          />
        </div>
        <div className="flex flex-col gap-6">
          {/* Ближайший отбой относится к завтрашнему утру. */}
          <SleepPlan schedule={schedule} isWeekend={isWeekend(addDays(dayDate, 1))} />
          <ModePanel />
        </div>
      </div>
    </Screen>
  );
}
