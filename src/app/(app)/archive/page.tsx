import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { TaskHistory } from "@/components/history/task-history";
import { Screen } from "@/components/shell/screen";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTaskHistory } from "@/lib/today/task-history";

export const generateMetadata = pageTitle("Корзина");

/** Корзина дел порциями. Архив привычек — на их экране. */
export default async function ArchivePage() {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const first = await getTaskHistory(await loadContext(userId), "archive");

  return (
    <Screen title={t("Корзина")} narrow>
      <TaskHistory kind="archive" first={first} />
    </Screen>
  );
}
