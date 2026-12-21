import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { Screen } from "@/components/shell/screen";
import { ListSkeleton } from "@/components/shell/skeletons";

export default async function DoneLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Выполненные")} narrow animated={false}>
      <ListSkeleton />
    </Screen>
  );
}
