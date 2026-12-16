import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArchiveList } from "@/components/archive/archive-list";
import { Screen } from "@/components/shell/screen";
import type { Difficulty } from "@/lib/rules/points";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext, unwrap } from "@/lib/today/context";

export const metadata: Metadata = { title: "Архив" };

const LIMIT = 500;

export default async function ArchivePage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { db } = await loadContext(userId);
  const tasks = unwrap(
    await db
      .from("focus_tasks")
      .select("id, title, day_date, note, difficulty")
      .match({ user_id: userId, status: "done" })
      .order("day_date", { ascending: false })
      .order("done_at", { ascending: false })
      .limit(LIMIT),
  );

  return (
    <Screen title="Архив">
      <ArchiveList
        limit={LIMIT}
        tasks={(tasks ?? []).map((task) => ({
          id: task.id,
          title: task.title,
          // У сделанного дела дата есть всегда: это проверяет база.
          day: task.day_date!,
          note: task.note,
          difficulty: task.difficulty as Difficulty,
        }))}
      />
    </Screen>
  );
}
