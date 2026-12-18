import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { redirect } from "next/navigation";
import { ArchivedHabits } from "@/components/history/archived-habits";
import { TaskHistory } from "@/components/history/task-history";
import { Screen } from "@/components/shell/screen";
import type { Difficulty } from "@/lib/rules/points";
import { dayDateAt, zonedClock } from "@/lib/rules/time";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

export const generateMetadata = pageTitle("Архив");

const LIMIT = 500;

export default async function ArchivePage() {
  await loadLanguage();
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db, timeZone, closesAt } = await loadContext(userId);
  const tasks = unwrap(
    await db
      .from("focus_tasks")
      .select("id, title, archived_at, note, difficulty, status")
      .eq("user_id", userId)
      .not("archived_at", "is", null)
      .order("archived_at", { ascending: false })
      .limit(LIMIT),
  );
  const closeTime = zonedClock(closesAt, timeZone);

  return (
    <Screen title={t("Архив")}>
      <TaskHistory
        kind="archive"
        limit={LIMIT}
        tasks={(tasks ?? []).map((task) => ({
          id: task.id,
          title: task.title,
          day: dayDateAt(new Date(task.archived_at!), timeZone, closeTime),
          note: task.note,
          difficulty: task.difficulty as Difficulty,
          done: task.status === "done",
        }))}
      />
      <ArchivedHabits />
    </Screen>
  );
}
