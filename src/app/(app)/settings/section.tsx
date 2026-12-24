import { NavSetup } from "@/components/shell/nav-setup";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AccountExit, Profile } from "@/components/account/profile";
import { InstallGuide } from "@/components/install-guide";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { ExportSettings } from "@/components/settings/export-settings";
import { SettingGroup, SettingRow } from "@/components/settings/group";
import { LanguagePicker } from "@/components/settings/language-picker";
import {
  GoalPicker,
  ModePicker,
  SoundSwitch,
  TaskPrefs,
} from "@/components/settings/prefs-settings";
import { NotifySettings } from "@/components/settings/notify-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { PushSettings } from "@/components/settings/push-settings";
import { RulesForm } from "@/components/settings/rules-form";
import { sectionTitle, type SettingsSection } from "@/components/settings/sections";
import { IntroButton, SettingsBack } from "@/components/settings/settings-nav";
import { TabSettings } from "@/components/settings/tab-settings";
import { GuideScreen } from "@/components/today/guide-screen";
import { t } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Person } from "@/lib/people/types";
import { currentUser } from "@/lib/supabase/user";

/** Один раздел настроек. Читает из базы только то, что нужно этому разделу. */
export async function SettingsSectionView({ id }: { id: SettingsSection }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <section aria-labelledby={`${id}-title`} className="flex min-w-0 flex-col gap-6">
      <SettingsBack id={id} />
      <h2 id={`${id}-title`} className="section-title max-lg:sr-only">
        {sectionTitle(id)}
      </h2>
      <Body
        id={id}
        userId={user.id}
        email={user.email}
        hasPassword={user.hasPassword}
        person={{ name: user.name || user.email, emoji: user.emoji, photo: user.photo }}
      />
    </section>
  );
}

/** Правила аккаунта: их половины лежат в разных разделах, а сохраняются вместе. */
async function readRules(userId: string) {
  const db = createAdminClient();
  const [settings, profile] = await Promise.all([
    db
      .from("settings")
      .select(
        `weekday_limit_minutes, weekend_limit_minutes, penalty_limit_minutes,
         emergency_limit_minutes, habit_bonus_minutes, minutes_per_point, penalty_enabled,
         sick_day_grants_bank, points_mode`,
      )
      .eq("user_id", userId)
      .single(),
    db.from("profiles").select("timezone, day_close_time").eq("user_id", userId).single(),
  ]);
  if (settings.error) throw settings.error;
  if (profile.error) throw profile.error;
  const { points_mode: mode, ...rules } = settings.data;
  return { mode, initial: { ...rules, ...profile.data } };
}

async function Body({
  id,
  userId,
  email,
  hasPassword,
  person,
}: {
  id: SettingsSection;
  userId: string;
  email: string;
  hasPassword: boolean;
  person: Pick<Person, "name" | "emoji" | "photo">;
}): Promise<ReactNode> {
  const db = createAdminClient();
  switch (id) {
    case "profile": {
      const { data, error } = await db
        .from("profiles")
        .select("name, emoji, photo, bio")
        .eq("user_id", userId)
        .single();
      if (error) throw error;
      return (
        <>
          <Profile {...data} email={email} hasPassword={hasPassword} />
          <ExportSettings />
          <AccountExit hasPassword={hasPassword} />
        </>
      );
    }
    case "privacy":
      return <PrivacySettings />;
    case "appearance":
      return <AppearanceSettings />;
    case "general": {
      const { initial } = await readRules(userId);
      return (
        <>
          <SettingGroup>
            <SettingRow title={t("Язык")}>
              <LanguagePicker />
            </SettingRow>
          </SettingGroup>
          <div className="md:hidden">
            <NavSetup person={person} />
          </div>
          <RulesForm initial={initial} part="time" />
          <InstallGuide />
        </>
      );
    }
    case "tasks":
      return (
        <>
          <TaskPrefs />
          <TabSettings />
        </>
      );
    case "guide":
      return (
        <>
          <IntroButton />
          <h3 className="section-title pt-2">{t("Быстрый ввод")}</h3>
          <GuideScreen />
        </>
      );
    case "points": {
      const { mode, initial } = await readRules(userId);
      return (
        <>
          <ModePicker />
          <GoalPicker />
          {mode === "points" && <RulesForm initial={initial} part="games" />}
        </>
      );
    }
    case "notifications":
      return (
        <>
          <PushSettings />
          <SoundSwitch />
          <NotifySettings />
        </>
      );
  }
}
