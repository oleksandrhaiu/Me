import { BackHead, Screen } from "@/components/shell/screen";
import { GuideScreen } from "@/components/today/guide-screen";
import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";

export async function generateMetadata() {
  await loadLanguage();
  return { title: t("Быстрый ввод") };
}

export default async function GuidePage() {
  await loadLanguage();
  return (
    <Screen
      title={t("Быстрый ввод")}
      head={<BackHead href="/" to={t("Задачи")} title={t("Быстрый ввод")} />}
      narrow
    >
      <GuideScreen />
    </Screen>
  );
}
