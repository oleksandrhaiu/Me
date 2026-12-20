import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { SettingsList } from "@/components/settings/settings-nav";
import { SettingsSectionView } from "./section";

export const generateMetadata = pageTitle("Настройки");

/** На телефоне — список разделов, на компьютере сразу открыт профиль. */
export default async function SettingsPage() {
  await loadLanguage();
  return (
    <>
      <SettingsList />
      <div className="max-lg:hidden">
        <SettingsSectionView id="profile" />
      </div>
    </>
  );
}
