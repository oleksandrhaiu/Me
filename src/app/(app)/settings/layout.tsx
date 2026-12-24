import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";
import { SettingsHead, SettingsNav } from "@/components/settings/settings-nav";
import { Screen } from "@/components/shell/screen";

/** Настройки как в macOS: разделы слева, справа открыт один. На телефоне — список и страницы. */
export default async function SettingsLayout({ children }: LayoutProps<"/settings">) {
  await loadLanguage();
  return (
    <Screen title={t("Настройки")} head={<SettingsHead />} animated={false}>
      <div className="grid items-start gap-x-14 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <SettingsNav />
        <div className="screen-in min-w-0">{children}</div>
      </div>
    </Screen>
  );
}
