import { Screen } from "@/components/shell/screen";
import { ListSkeleton } from "@/components/shell/skeletons";
import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";

export default async function GuideLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Советы")} head={null} narrow animated={false}>
      <ListSkeleton />
    </Screen>
  );
}
