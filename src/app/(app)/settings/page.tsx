import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Profile } from "@/components/account/profile";
import { ExportSettings } from "@/components/settings/export-settings";
import { LanguagePicker } from "@/components/settings/language-picker";
import { PushSettings } from "@/components/settings/push-settings";
import { RulesForm } from "@/components/settings/rules-form";
import { TabSettings } from "@/components/settings/tab-settings";
import { ShortcutSettings } from "@/components/settings/shortcut-settings";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/supabase/user";

export const generateMetadata = pageTitle("Настройки");

export default async function SettingsPage() {
  await loadLanguage();
  const user = await currentUser();
  if (!user) redirect("/login");

  const db = createAdminClient();
  const [settingsResult, profileResult, requestHeaders] = await Promise.all([
    db
      .from("settings")
      .select(
        `weekday_limit_minutes, weekend_limit_minutes, penalty_limit_minutes,
         emergency_limit_minutes, habit_bonus_minutes, minutes_per_point, penalty_enabled, sick_day_grants_bank`,
      )
      .eq("user_id", user.id)
      .single(),
    db
      .from("profiles")
      .select("name, emoji, photo, bio, timezone, day_close_time, api_token_hash")
      .eq("user_id", user.id)
      .single(),
    headers(),
  ]);
  if (settingsResult.error) throw settingsResult.error;
  if (profileResult.error) throw profileResult.error;

  // Хэш токена на клиент не уходит, только факт, что токен есть.
  const { api_token_hash, name, emoji, photo, bio, ...profile } = profileResult.data;
  const host = requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";

  return (
    <Screen title={t("Настройки")} head={<MeTabs />}>
      <div className="grid grid-cols-1 items-start gap-x-16 gap-y-9 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-9">
          <Profile
            name={name}
            emoji={emoji}
            photo={photo}
            bio={bio}
            email={user.email}
            hasPassword={user.hasPassword}
          />
          <section className="flex flex-col items-start gap-3">
            <h2 className="text-lg font-bold">{t("Язык")}</h2>
            <LanguagePicker />
          </section>
          <PushSettings />
        </div>
        <div className="flex min-w-0 flex-col gap-9">
          <TabSettings />
          <RulesForm initial={{ ...settingsResult.data, ...profile }} />
          <ShortcutSettings
            url={`${protocol}://${host}/api/sleep/checkin`}
            hasToken={api_token_hash !== null}
          />
          <ExportSettings />
        </div>
      </div>
    </Screen>
  );
}
