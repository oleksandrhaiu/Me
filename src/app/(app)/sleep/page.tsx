import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { Screen } from "@/components/shell/screen";
import { SleepSky } from "@/components/sleep/sleep-hero";
import { SleepScreen } from "@/components/sleep/sleep-screen";
import { readSchedule, toNight } from "@/lib/rules/schedule";
import { fallAsleep, readPlan } from "@/lib/rules/sleep-plan";
import { addDays } from "@/lib/rules/time";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

export const generateMetadata = pageTitle("Сон");

/** Четыре недели: их листают на экране без новых запросов. */
const DAYS = 28;

export default async function SleepPage() {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db, dayDate, settings, timeZone } = await loadContext(userId);
  const logs = unwrap(
    await db
      .from("sleep_logs")
      .select("day_date, bedtime_at, wake_at, duration_minutes, status, source")
      .eq("user_id", userId)
      .gt("day_date", addDays(dayDate, -DAYS))
      .lte("day_date", dayDate)
      .order("day_date"),
  );
  const schedule = readSchedule(settings);
  const plan = readPlan(settings.sleep_plan);
  return (
    <Screen title={t("Сон")} head={null} backdrop={<SleepSky />}>
      <SleepScreen
        nights={(logs ?? []).map((log) => toNight(log, timeZone, fallAsleep(plan.answers)))}
        schedule={schedule}
        plan={plan}
        tuned={Boolean(settings.sleep_tuned)}
        today={dayDate}
      />
    </Screen>
  );
}
