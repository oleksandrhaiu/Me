import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { Screen } from "@/components/shell/screen";
import { SleepSky } from "@/components/sleep/sleep-hero";
import { SleepSkeleton } from "@/components/shell/skeletons";

export default async function SleepLoading() {
  await loadLanguage();
  return (
    <Screen title={t("Сон")} head={null} backdrop={<SleepSky />} animated={false}>
      <SleepSkeleton />
    </Screen>
  );
}
