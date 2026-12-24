import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { Screen } from "@/components/shell/screen";
import { ProgressSkeleton } from "@/components/shell/skeletons";

export default async function ProgressLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Прогресс")} animated={false}>
      <ProgressSkeleton />
    </Screen>
  );
}
