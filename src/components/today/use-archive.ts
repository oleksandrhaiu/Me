"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { withTaskPatch } from "@/lib/rules/optimistic";
import { useToday } from "./today-provider";

interface Archivable {
  id: string;
  title: string;
  done: boolean;
}

/** Убирает дело в архив или возвращает. true — получилось. */
export function useArchive() {
  const { send, showToast } = useToday();
  const router = useRouter();

  async function change({ id, title, done }: Archivable, archived: boolean): Promise<boolean> {
    const error = await send(
      archived ? "POST" : "DELETE",
      `/api/tasks/${id}/archive`,
      undefined,
      withTaskPatch(id, { archived, ...(!done && { day: null }) }),
    );
    if (error) {
      showToast({ id: "archive", title: error, tone: "error" });
      return false;
    }
    showToast({
      id: "archive",
      title: archived
        ? t("В архиве")
        : done
          ? t("Вернулась в «Выполненные»")
          : t("Вернулась в задачи"),
      body: title,
    });
    // Экраны «Выполненные» и «Архив» приходят с сервера.
    router.refresh();
    return true;
  }

  return {
    archive: (task: Archivable) => change(task, true),
    restore: (task: Archivable) => change(task, false),
  };
}
