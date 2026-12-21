"use client";

import { useState } from "react";
import { request, reload, useRemote } from "@/components/people/remote";
import { HabitDeleteDialog } from "@/components/today/habit-delete";
import { useToday } from "@/components/today/today-provider";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

const PATH = "/api/habits/archived";

/** Привычки в архиве. Вернуть — и она снова в списке, со всей историей. */
export function ArchivedHabits() {
  const { refresh, showToast } = useToday();
  const { data } = useRemote<{ id: string; name: string }[]>(PATH);
  const [asking, setAsking] = useState<{ id: string; name: string } | null>(null);
  if (!data?.length) return null;

  async function restore(id: string) {
    const { error } = await request("PATCH", `/api/habits/${id}`, { active: true });
    if (error) return showToast({ id: "habit", title: error, tone: "error" });
    await reload(PATH);
    refresh();
  }

  async function remove(id: string) {
    setAsking(null);
    const { error } = await request("DELETE", `/api/habits/${id}`);
    if (error) return showToast({ id: "habit", title: error, tone: "error" });
    await reload(PATH);
    refresh();
  }

  return (
    <section aria-label={t("Привычки")} className="flex flex-col gap-3">
      <h2 className="section-title">{t("Привычки")}</h2>
      <ul className="group-card">
        {data.map(({ id, name }) => (
          <li key={id} className="row-line flex items-center gap-3 py-2 pr-2 pl-3">
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <button
              type="button"
              aria-label={`${t("Вернуть")}: ${name}`}
              onClick={() => void restore(id)}
              className="btn btn-sm shrink-0"
            >
              {t("Вернуть")}
            </button>
            <button
              type="button"
              aria-label={`${t("Удалить")}: ${name}`}
              title={t("Удалить насовсем")}
              onClick={() => setAsking({ id, name })}
              className="icon-btn hover:text-danger"
            >
              <Icon path={ICONS.trash} className="size-4.5" />
            </button>
          </li>
        ))}
      </ul>
      {asking && (
        <HabitDeleteDialog
          name={asking.name}
          onClose={() => setAsking(null)}
          onDelete={() => void remove(asking.id)}
        />
      )}
    </section>
  );
}
