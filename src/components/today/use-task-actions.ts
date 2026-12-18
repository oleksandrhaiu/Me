"use client";

import { t } from "@/lib/i18n";
import { useCallback } from "react";
import { withTask, withTaskPatch } from "@/lib/rules/optimistic";
import type { TodayTask } from "@/lib/today/types";
import { useToday } from "./today-provider";

export function useTaskActions() {
  const { state, act, showToast } = useToday();

  const change = useCallback(
    (id: string, patch: Partial<TodayTask>) =>
      act("PATCH", `/api/tasks/${id}`, patch, withTaskPatch(id, patch)),
    [act],
  );

  function duplicate(task: TodayTask) {
    const parent = state.tasks.find(({ id }) => id === task.parentId);
    const copy = {
      id: crypto.randomUUID(),
      title: task.title,
      difficulty: task.difficulty,
      priority: task.priority,
      day: task.done ? state.dayDate : task.day,
      note: task.note,
      plan: task.plan,
      tags: task.tags,
      listId: task.listId,
      parentId: parent && !parent.done ? parent.id : null,
    };
    act("POST", "/api/tasks", copy, withTask(copy));
    showToast({ id: "duplicate", title: t("Копия готова"), body: task.title });
  }

  async function copyLink(task: TodayTask) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?task=${task.id}`);
      showToast({ id: "link", title: t("Ссылка скопирована"), body: task.title });
    } catch {
      showToast({ id: "link", title: t("Браузер не дал скопировать ссылку"), tone: "error" });
    }
  }

  return { change, duplicate, copyLink };
}
