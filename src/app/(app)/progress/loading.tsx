import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import { ProgressSkeleton } from "@/components/shell/skeletons";

export default async function ProgressLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Прогресс")} head={<MeTabs />} animated={false}>
      <ProgressSkeleton />
    </Screen>
  );
}
