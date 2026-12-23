"use client";

import { useState } from "react";
import { ARCHIVED_HABITS, useHabitArchive } from "@/components/habits/use-habit-archive";
import { useRemote } from "@/components/people/remote";
import { HabitDeleteDialog } from "@/components/today/habit-delete";
import { withEmoji } from "@/lib/rules/emoji";
import { t } from "@/lib/i18n";
import { RemovedRow } from "./removed-row";

/** Архив привычек свёрнут под их списком. Вернуть — и привычка снова там, со всей историей. */
export function ArchivedHabits() {
  const { restore, remove } = useHabitArchive();
  const { data } = useRemote<{ id: string; name: string; emoji: string | null }[]>(ARCHIVED_HABITS);
  const [asking, setAsking] = useState<{ id: string; name: string } | null>(null);
  if (!data?.length) return null;

  return (
    <section aria-label={t("В архиве")}>
      <details>
        <summary className="fold text-sm text-muted">
          {t("В архиве")} <span className="tabular-nums">{data.length}</span>
        </summary>
        <ul className="group-card mt-2">
          {data.map((habit) => (
            <RemovedRow
              key={habit.id}
              title={withEmoji(habit)}
              onRestore={() => void restore(habit)}
              onDelete={() => setAsking(habit)}
            />
          ))}
        </ul>
      </details>
      {asking && (
        <HabitDeleteDialog
          name={asking.name}
          onClose={() => setAsking(null)}
          onDelete={() => {
            setAsking(null);
            void remove(asking);
          }}
        />
      )}
    </section>
  );
}
