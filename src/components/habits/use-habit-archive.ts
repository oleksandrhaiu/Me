"use client";

import { usePathname, useRouter } from "next/navigation";
import { patchRemote, reload } from "@/components/people/remote";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { withoutHabit } from "@/lib/rules/optimistic";

export const ARCHIVED_HABITS = "/api/habits/archived";
type Named = { id: string; name: string };
const TOAST = "habit";

/** Архив привычек: убрать, вернуть и удалить насовсем. Плашки — как у корзины дел. */
export function useHabitArchive() {
  const { send, showToast, hideToast, openHabit } = useToday();
  const router = useRouter();
  const path = usePathname();

  /** Меняет список архива сразу. Не вышло — список с сервера вернёт всё как было. */
  async function change(id: string, method: string, body?: unknown, away = false) {
    if (!away) {
      patchRemote<Named[]>(ARCHIVED_HABITS, (habits) => habits.filter((item) => item.id !== id));
    }
    const error = await send(
      method,
      `/api/habits/${id}`,
      body,
      away ? withoutHabit(id) : undefined,
    );
    if (error) showToast({ id: TOAST, title: error, tone: "error" });
    void reload(ARCHIVED_HABITS);
    return !error;
  }

  async function restore({ id, name }: Named) {
    if (!(await change(id, "PATCH", { active: true }))) return;
    showToast({
      id: TOAST,
      title: t("Вернулась в «{0}»", t("Привычки")),
      body: name,
      open: () => {
        hideToast(TOAST);
        openHabit(id);
        if (path !== "/habits") router.push("/habits");
      },
    });
  }

  return {
    restore,
    remove: ({ id }: Named) => change(id, "DELETE"),
    archive({ id, name }: Named) {
      showToast({
        id: TOAST,
        title: t("В архиве"),
        body: name,
        undo: () => {
          hideToast(TOAST);
          void change(id, "PATCH", { active: true });
        },
      });
      void change(id, "PATCH", { active: false }, true);
    },
  };
}
