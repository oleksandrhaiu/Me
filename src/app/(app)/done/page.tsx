import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TaskHistory } from "@/components/history/task-history";
import { Screen } from "@/components/shell/screen";
import type { Difficulty } from "@/lib/rules/points";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

export const metadata: Metadata = { title: "Выполненные" };

const LIMIT = 500;

export default async function DonePage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db } = await loadContext(userId);
  const tasks = unwrap(
    await db
      .from("focus_tasks")
      .select("id, title, day_date, note, difficulty")
      .match({ user_id: userId, status: "done" })
      .is("archived_at", null)
      .order("day_date", { ascending: false })
      .order("done_at", { ascending: false })
      .limit(LIMIT),
  );

  return (
    <Screen title="Выполненные">
      <TaskHistory
        kind="done"
        limit={LIMIT}
        tasks={(tasks ?? []).map((task) => ({
          id: task.id,
          title: task.title,
          // У сделанного дела дата есть всегда: это проверяет база.
          day: task.day_date!,
          note: task.note,
          difficulty: task.difficulty as Difficulty,
          done: true,
        }))}
      />
    </Screen>
  );
}
