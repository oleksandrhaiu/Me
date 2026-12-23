"use client";

import { plural, t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import type { Optimistic } from "@/lib/rules/optimistic";
import type { HistoryTask, TodayTask } from "@/lib/today/types";
import { overdueSince, type ListKey } from "./lists";
import { useToday } from "./today-provider";

type Removable = Pick<TodayTask, "id" | "title">;
const TOAST = "trash";

/** Корзина дел: убрать, отменить и вернуть. Подзадачи ходят вместе с главным делом. */
export function useTrash() {
  const { state, send, act, showToast, hideToast, setList, openTask } = useToday();
  const router = useRouter();

  const fail = (title: string) => showToast({ id: TOAST, title, tone: "error" });

  /** Кладёт в корзину молча. undo возвращает всё, как было, sent — получилось ли. */
  function take(picked: Removable[]) {
    const chosen = new Set(picked.map(({ id }) => id));
    const parentOf = (id: string) => state.tasks.find((task) => task.id === id)?.parentId;
    // Подзадача выбранного дела уйдёт вместе с ним.
    const items = picked.filter(({ id }) => !chosen.has(parentOf(id) ?? ""));
    const gone = state.tasks.filter(
      ({ id, parentId, archived }) => !archived && (chosen.has(id) || chosen.has(parentId ?? "")),
    );
    const ids = new Set(gone.map(({ id }) => id));
    const without: Optimistic = (current) => ({
      ...current,
      tasks: current.tasks.filter(({ id }) => !ids.has(id)),
    });
    const withBack: Optimistic = (current) => ({
      ...current,
      tasks: [...current.tasks.filter(({ id }) => !ids.has(id)), ...gone],
    });

    function undo() {
      for (const { id } of items) {
        act("DELETE", `/api/tasks/${id}/archive`, undefined, withBack);
      }
      // В корзине у несделанного дела даты нет: возвращаем и её.
      for (const task of gone) {
        const day = overdueSince(task, state.dayDate) ?? task.day;
        if (!task.done && day) act("PATCH", `/api/tasks/${task.id}`, { day }, withBack);
      }
    }
    async function sendAll(): Promise<boolean> {
      const errors = await Promise.all(
        items.map(({ id }) => send("POST", `/api/tasks/${id}/archive`, undefined, without)),
      );
      const error = errors.find(Boolean);
      if (error) fail(error);
      return !error;
    }
    return { items, undo, sent: sendAll() };
  }

  /** onUndo — вернуть строку на экране, который живёт своими данными. */
  function remove(picked: Removable[], onUndo?: () => void): Promise<boolean> {
    const { items, undo, sent } = take(picked);
    showToast({
      id: TOAST,
      title: t("В корзине"),
      body: items.length === 1 ? undefined : plural(items.length, "задача|задачи|задач"),
      undo: () => {
        hideToast(TOAST);
        onUndo?.();
        undo();
      },
    });
    return sent;
  }

  /** Возвращает дело из корзины и говорит, где его искать. */
  async function restore(task: HistoryTask): Promise<boolean> {
    const error = await send("DELETE", `/api/tasks/${task.id}/archive`);
    if (error) {
      fail(error);
      return false;
    }
    const list = state.lists.find(({ id }) => id === task.listId);
    const place = task.done ? t("Выполненные") : (list?.title ?? t("Входящие"));
    showToast({
      id: TOAST,
      title: t("Вернулась в «{0}»", place),
      open: () => {
        hideToast(TOAST);
        if (task.done) return router.push("/done");
        const key: ListKey = list ? `list:${list.id}` : "inbox";
        setList(key);
        openTask(task.id);
        router.push("/");
      },
    });
    return true;
  }

  return { take, remove, restore };
}
