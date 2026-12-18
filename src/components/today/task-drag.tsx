"use client";

import { t } from "@/lib/i18n";
import type { ReactNode } from "react";
import { withList } from "@/lib/rules/optimistic";
import { moveTab } from "@/lib/rules/sidebar";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { DragProvider, type Dragged, type DropTarget } from "./drag";
import { BUILT_IN, tabKeys, tabsOf, withEmoji } from "./lists";
import { useToday } from "./today-provider";
import { useArchive } from "./use-archive";
import { useSidebar } from "./use-sidebar";
import { useTaskActions } from "./use-task-actions";

const isBuiltIn = (key: string) => BUILT_IN.some((tab) => tab.key === key);
const kindOf = (key: string) => (isBuiltIn(key) ? "built-in" : key.split(":")[0]);

/** Куда встанет вкладка, если её отпустить. null — сюда нельзя. */
export function tabPlace(key: string, { key: target, ratio }: DropTarget) {
  const [from, to] = [kindOf(key), kindOf(target)];
  if (key === target) return null;
  if (from === "list" && to === "folder") {
    return ratio < 0.3 ? "before" : ratio > 0.8 ? "after" : "into";
  }
  const own = (kind: string) => kind === "list" || kind === "folder";
  if (from !== to && !(own(from) && own(to))) return null;
  return ratio < 0.5 ? "before" : "after";
}

/** Что происходит, когда дело или вкладку отпустили над колонкой. */
export function TaskDrag({ children }: { children: ReactNode }) {
  const { state, act, showToast } = useToday();
  const { change } = useTaskActions();
  const { archive } = useArchive();
  const { setOrder } = useSidebar();

  function dropTask(task: TodayTask, key: string) {
    const [kind, ...rest] = key.split(":");
    const id = rest.join(":");
    // Подзадачи едут вместе с делом, иначе в новом списке их не видно.
    const move = (patch: Partial<TodayTask>) => {
      for (const item of [task, ...state.tasks.filter((other) => other.parentId === task.id)]) {
        if (!item.done || patch.day === undefined) change(item.id, patch);
      }
    };
    const toList = (listId: string) => {
      if (task.listId === listId) return;
      move({ listId });
      const list = state.lists.find((item) => item.id === listId);
      showToast({ id: "moved", title: list ? withEmoji(list) : t("В списке"), body: task.title });
    };

    if (kind === "list") return toList(id);
    if (kind === "folder") {
      const folder = tabsOf(state).own.find((item) => item.key === key);
      const first = folder && "lists" in folder ? folder.lists[0] : undefined;
      if (first) return toList(first.id);
      return showToast({ id: "moved", title: t("В папке пока нет списков"), tone: "error" });
    }
    if (kind === "tag") {
      if (!task.tags.includes(id)) change(task.id, { tags: [...task.tags, id] });
      return;
    }
    if (kind === "archive") return void archive(task);
    if (kind === "done") {
      if (!task.done) act("PATCH", `/api/tasks/${task.id}`, { done: true });
      return;
    }
    if (task.done) {
      return showToast({ id: "moved", title: t("Дело уже сделано"), tone: "error" });
    }
    if (kind === "all") return;
    if (kind === "today") move({ day: state.dayDate });
    else if (kind === "upcoming") move({ day: addDays(state.dayDate, 1) });
    else move({ day: null, listId: null });
  }

  function dropTab(key: string, target: DropTarget) {
    const place = tabPlace(key, target);
    if (!place) return;
    const list = state.lists.find(({ id }) => key === `list:${id}`);
    if (list) {
      const over = state.lists.find(({ id }) => target.key === `list:${id}`);
      const folderId =
        place === "into" ? target.key.slice("folder:".length) : (over?.folderId ?? null);
      if (folderId !== list.folderId) {
        const next = { ...list, folderId };
        act("PATCH", `/api/lists/${list.id}`, next, withList(next));
      }
    }
    setOrder(moveTab(tabKeys(state), key, target.key, place !== "before"));
  }

  function onDrop({ kind, id }: Dragged, target: DropTarget) {
    if (kind === "tab") return dropTab(id, target);
    const task = state.tasks.find((item) => item.id === id);
    if (task) dropTask(task, target.key);
  }

  return <DragProvider onDrop={onDrop}>{children}</DragProvider>;
}
