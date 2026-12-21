import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { ArchivedHabits } from "@/components/history/archived-habits";
import { TaskHistory } from "@/components/history/task-history";
import { Screen } from "@/components/shell/screen";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTaskHistory } from "@/lib/today/task-history";

export const generateMetadata = pageTitle("Архив");

/** Архив дел порциями и архив привычек. */
export default async function ArchivePage() {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const first = await getTaskHistory(await loadContext(userId), "archive");

  return (
    <Screen title={t("Архив")} narrow>
      <TaskHistory kind="archive" first={first} />
      <ArchivedHabits />
    </Screen>
  );
}
