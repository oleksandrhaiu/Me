import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { Screen } from "@/components/shell/screen";
import { ListSkeleton } from "@/components/shell/skeletons";

export default async function ArchiveLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Корзина")} narrow animated={false}>
      <ListSkeleton />
    </Screen>
  );
}
