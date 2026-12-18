import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import { SettingsSkeleton } from "@/components/shell/skeletons";

export default async function SettingsLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Настройки")} head={<MeTabs />} animated={false}>
      <SettingsSkeleton />
    </Screen>
  );
}
