import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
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
  const [nights, profile, requestHeaders] = await Promise.all([
    db
      .from("sleep_logs")
      .select("day_date, bedtime_at, wake_at, duration_minutes, status, source")
      .eq("user_id", userId)
      .gt("day_date", addDays(dayDate, -DAYS))
      .lte("day_date", dayDate)
      .order("day_date"),
    db.from("profiles").select("api_token_hash").eq("user_id", userId).single(),
    headers(),
  ]);
  const logs = unwrap(nights);
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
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
        auto={
          // Хэш токена на клиент не уходит, только факт, что токен есть.
          <ShortcutSettings
            url={`${protocol}://${host}/api/sleep/checkin`}
            hasToken={Boolean(unwrap(profile)?.api_token_hash)}
          />
        }
      />
    </Screen>
  );
}
