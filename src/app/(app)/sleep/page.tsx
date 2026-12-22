import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { Screen } from "@/components/shell/screen";
import { Nights } from "@/components/sleep/nights";
import { SleepHero, SleepSky } from "@/components/sleep/sleep-hero";
import { SleepGap, SleepSettings } from "@/components/sleep/sleep-plan";
import { readSchedule, toNight } from "@/lib/rules/schedule";
import { addDays, isWeekend } from "@/lib/rules/time";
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
  // Ближайший отбой относится к завтрашнему утру.
  const tonight = isWeekend(addDays(dayDate, 1)) ? schedule.weekend : schedule.weekday;

  const nights = (logs ?? []).map((log) => toNight(log, timeZone));

  return (
    <Screen title={t("Сон")} head={null} backdrop={<SleepSky />}>
      <SleepHero
        bed={tonight.bed}
        manual={nights.some(({ day, manual }) => day === dayDate && manual)}
      >
        <SleepSettings
          schedule={schedule}
          tonight={tonight}
          tuned={Boolean(settings.sleep_tuned)}
        />
      </SleepHero>
      <Nights
        nights={nights}
        schedule={schedule}
        today={dayDate}
      />
      <SleepGap schedule={schedule} />
    </Screen>
  );
}
