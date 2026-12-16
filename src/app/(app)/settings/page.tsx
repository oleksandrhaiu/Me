import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ExportSettings } from "@/components/settings/export-settings";
import { LogoutButton } from "@/components/settings/logout-button";
import { PushSettings } from "@/components/settings/push-settings";
import { RulesForm } from "@/components/settings/rules-form";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
import { Screen } from "@/components/shell/screen";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUserId } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Настройки" };

export default async function SettingsPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const db = createAdminClient();
  const [settingsResult, profileResult, requestHeaders] = await Promise.all([
    db
      .from("settings")
      .select(
        `weekday_bed_start, weekday_bed_end, weekday_wake_start, weekday_wake_end,
         weekend_bed_start, weekend_bed_end, weekend_wake_start, weekend_wake_end,
         min_sleep_minutes, weekday_limit_minutes, weekend_limit_minutes,
         penalty_limit_minutes, emergency_limit_minutes, habit_bonus_minutes,
         penalty_enabled, sick_day_grants_bank, urge_plan`,
      )
      .eq("user_id", userId)
      .single(),
    db
      .from("profiles")
      .select("timezone, day_close_time, api_token_hash")
      .eq("user_id", userId)
      .single(),
    headers(),
  ]);
  if (settingsResult.error) throw settingsResult.error;
  if (profileResult.error) throw profileResult.error;

  // Хэш токена на клиент не уходит, только факт, что токен есть.
  const { api_token_hash, ...profile } = profileResult.data;
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";

  return (
    <Screen title="Правила и настройки">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <RulesForm initial={{ ...settingsResult.data, ...profile }} />
        <div className="flex flex-col gap-6">
      <PushSettings />
      <ShortcutSettings
        url={`${protocol}://${host}/api/sleep/checkin`}
        hasToken={api_token_hash !== null}
      />
      <ExportSettings />
      <LogoutButton />
        </div>
      </div>
    </Screen>
  );
}
