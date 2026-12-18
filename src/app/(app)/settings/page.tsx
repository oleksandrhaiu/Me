import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Profile } from "@/components/account/profile";
import { ExportSettings } from "@/components/settings/export-settings";
import { LanguagePicker } from "@/components/settings/language-picker";
import {
  ModePicker,
  MobileTabsPicker,
  SoundSwitch,
  TaskPrefs,
} from "@/components/settings/prefs-settings";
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
         emergency_limit_minutes, habit_bonus_minutes, minutes_per_point, penalty_enabled, sick_day_grants_bank,
         points_mode`,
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

  const { points_mode, ...rules } = settingsResult.data;
  const initial = { ...rules, ...profile };
  const sections = [
    { id: "profile", title: t("Профиль") },
    { id: "look", title: t("Язык и меню") },
    { id: "tasks", title: t("Дела") },
    { id: "points", title: t("Очки и игры") },
    { id: "day", title: t("День") },
    { id: "apps", title: t("Уведомления и приложения") },
    { id: "data", title: t("Данные") },
  ];
  const title = (id: string) => sections.find((item) => item.id === id)?.title;

  return (
    <Screen title={t("Настройки")} head={<MeTabs />}>
      <div className="grid items-start gap-x-14 lg:grid-cols-[11rem_minmax(0,42rem)]">
        <nav aria-label={t("Разделы настроек")} className="sticky top-0 hidden lg:block">
          <ul className="flex flex-col gap-0.5">
            {sections.map(({ id, title }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="block rounded-control px-3 py-2 text-sm font-semibold text-muted transition-colors hover:bg-white/5 hover:text-foreground"
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col">
          <Section id="profile" title={title("profile")}>
            <Profile
              name={name}
              emoji={emoji}
              photo={photo}
              bio={bio}
              email={user.email}
              hasPassword={user.hasPassword}
            />
          </Section>
          <Section id="look" title={title("look")}>
            <LanguagePicker />
            <div className="flex flex-col gap-3 md:hidden">
              <h3 className="font-semibold">{t("Нижнее меню")}</h3>
              <MobileTabsPicker />
            </div>
            <SoundSwitch />
          </Section>
          <Section id="tasks" title={title("tasks")}>
            <TaskPrefs />
            <TabSettings />
          </Section>
          <Section id="points" title={title("points")}>
            <ModePicker />
            {points_mode === "points" && <RulesForm initial={initial} part="games" />}
          </Section>
          <Section id="day" title={title("day")}>
            <RulesForm initial={initial} part="time" />
          </Section>
          <Section id="apps" title={title("apps")}>
            <PushSettings />
            <ShortcutSettings
              url={`${protocol}://${host}/api/sleep/checkin`}
              hasToken={api_token_hash !== null}
            />
          </Section>
          <Section id="data" title={title("data")}>
            <ExportSettings />
          </Section>
        </div>
      </div>
    </Screen>
  );
}

/** Раздел настроек: заголовок мелко над группой, между разделами — линия. */
function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-6 flex-col gap-6 border-t border-white/6 py-8 first:border-0 first:pt-0"
    >
      <h2 id={`${id}-title`} className="text-xs font-bold tracking-[0.08em] text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
