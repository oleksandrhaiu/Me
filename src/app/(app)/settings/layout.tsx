import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";
import { SettingsNav } from "@/components/settings/settings-nav";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";

/** Настройки как в macOS: разделы слева, справа открыт один. На телефоне — список и страницы. */
export default async function SettingsLayout({ children }: LayoutProps<"/settings">) {
  await loadLanguage();
  return (
    <Screen title={t("Настройки")} head={<MeTabs />} animated={false}>
      <div className="grid items-start gap-x-14 lg:grid-cols-[11rem_minmax(0,42rem)]">
        <SettingsNav />
        <div className="screen-in min-w-0">{children}</div>
      </div>
    </Screen>
  );
}
