import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { TaskHistory } from "@/components/history/task-history";
import { Screen } from "@/components/shell/screen";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTaskHistory } from "@/lib/today/task-history";

export const generateMetadata = pageTitle("Выполненные");

/** Выполненные дела: первая порция сразу, остальное — «Показать ещё». */
export default async function DonePage() {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const first = await getTaskHistory(await loadContext(userId), "done");

  return (
    <Screen title={t("Выполненные")} narrow>
      <TaskHistory kind="done" first={first} />
    </Screen>
  );
}
