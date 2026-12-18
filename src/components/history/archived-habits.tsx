"use client";

import { request, reload, useRemote } from "@/components/people/remote";
import { useToday } from "@/components/today/today-provider";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";

const PATH = "/api/habits/archived";

/** Привычки в архиве. Вернуть — и она снова в списке, со всей историей. */
export function ArchivedHabits() {
  const { refresh, showToast } = useToday();
  const { data } = useRemote<{ id: string; name: string }[]>(PATH);
  if (!data?.length) return null;

  async function restore(id: string) {
    const { error } = await request("PATCH", `/api/habits/${id}`, { active: true });
    if (error) return showToast({ id: "habit", title: error, tone: "error" });
    await reload(PATH);
    refresh();
  }

  async function remove(id: string) {
    const { error } = await request("DELETE", `/api/habits/${id}`);
    if (error) return showToast({ id: "habit", title: error, tone: "error" });
    await reload(PATH);
    refresh();
  }

  return (
    <section aria-label={t("Привычки")} className="mt-8 flex flex-col">
      <h2 className="pb-1 text-lg font-bold">{t("Привычки")}</h2>
      <ul>
        {data.map(({ id, name }) => (
          <li key={id} className="row-line flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <button
              type="button"
              aria-label={`${t("Вернуть")}: ${name}`}
              onClick={() => void restore(id)}
              className="btn shrink-0 px-3 py-1.5 text-sm"
            >
              {t("Вернуть")}
            </button>
            <button
              type="button"
              aria-label={`${t("Удалить")}: ${name}`}
              title={t("Удалить насовсем")}
              onClick={() => void remove(id)}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-danger"
            >
              <Icon path={ICONS.trash} className="size-4.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
