"use client";

import { t } from "@/lib/i18n";
import { useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import type { TodayTask } from "@/lib/today/types";
import { useStartFocus } from "./start-focus";
import { overdueSince } from "./lists";
import { PointsPart, PriorityPart, WhenPart } from "./menu-parts";
import { DatePicker, ListOptions, ParentOptions, TagOptions, scheduleOf } from "./task-options";
import { useToday } from "./today-provider";
import { useTrash } from "./use-trash";
import { useTaskActions } from "./use-task-actions";
import { hasPoints } from "@/lib/rules/prefs";

const VIEWS = {
  get date() {
    return t("Дата");
  },
  get parent() {
    return t("Часть задачи");
  },
  get list() {
    return t("Список");
  },
  get tags() {
    return t("Метки");
  },
  get points() {
    return t("Очки");
  },
};
export type MenuView = keyof typeof VIEWS;

/** Всё, что можно сделать с делом: по правой кнопке мыши или по «⋯». */
export function TaskMenu({
  task,
  at,
  part,
  onClose,
}: {
  task: TodayTask;
  at: Point;
  /** Открыто прямо из строки: только это, без остального меню. */
  part?: MenuView;
  onClose: () => void;
}) {
  const { state, selectedId, openTask } = useToday();
  const { change, duplicate, copyLink } = useTaskActions();
  const { remove } = useTrash();
  const startFocus = useStartFocus();
  const [view, setView] = useState<MenuView | null>(part ?? null);
  const today = state.dayDate;
  const hasSubtasks = state.tasks.some(({ parentId }) => parentId === task.id);

  const set = (patch: Partial<TodayTask>) => {
    change(task.id, patch);
    onClose();
  };
  const item = (
    icon: keyof typeof ICONS,
    label: ReactNode,
    onSelect: () => void,
    { opens = false, danger = false } = {},
  ) => (
    <MenuItem
      selected={false}
      onSelect={() => {
        onSelect();
        if (!opens) onClose();
      }}
    >
      <Icon path={ICONS[icon]} className={`size-4.5 ${danger ? "text-danger" : "text-muted"}`} />
      <span className={`min-w-0 flex-1 truncate ${danger ? "text-danger" : ""}`}>{label}</span>
      {opens && <Icon path={ICONS.next} className="size-3.5 text-muted" />}
    </MenuItem>
  );

  if (view) {
    return (
      <Popover label={VIEWS[view]} at={at} onClose={onClose}>
        {!part && (
          <button
            type="button"
            onClick={() => setView(null)}
            className="mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold text-muted transition-colors hover:text-foreground"
          >
            <Icon path={ICONS.back} />
            {VIEWS[view]}
          </button>
        )}
        {view === "points" && (
          <PointsPart value={task.difficulty} onPick={(difficulty) => set({ difficulty })} />
        )}
        {view === "date" && (
          <DatePicker value={scheduleOf(task)} onPick={(schedule) => set(schedule)} />
        )}
        {view === "parent" && (
          <ParentOptions task={task} onPick={(parentId) => set({ parentId })} />
        )}
        {view === "list" && (
          <ListOptions value={task.listId} onPick={(listId) => set({ listId })} />
        )}
        {view === "tags" && (
          <TagOptions value={task.tags} onChange={(tags) => change(task.id, { tags })} />
        )}
      </Popover>
    );
  }

  return (
    <Popover label={t("Действия: {0}", task.title)} at={at} onClose={onClose}>
      {!task.done && (
        <WhenPart
          // Перенесённое дело просрочено: «Сегодня» ему ещё не выбирали.
          value={overdueSince(task, today) ?? task.day}
          clearable={task.day !== null}
          onDay={(day) => set({ day })}
          onClear={() => set({ day: null, time: null, reminds: [], repeat: null })}
          onCustom={() => setView("date")}
        />
      )}
      <PriorityPart value={task.priority} onPick={(priority) => set({ priority })} />
      {/* Очки — как у нескольких дел: в одно нажатие. После начала работы сложность не меняют. */}
      {hasPoints(state.prefs.pointsMode) && !task.done && task.focusMinutes === 0 && (
        <PointsPart value={task.difficulty} onPick={(difficulty) => set({ difficulty })} />
      )}
      <hr className="my-1.5 border-foreground/8" />
      {!task.parentId &&
        !task.done &&
        item("subtask", t("Добавить подзадачу"), () => {
          openTask(task.id);
          // Поле появится вместе с панелью дела.
          setTimeout(() => document.querySelector<HTMLInputElement>("[name=subtask]")?.focus(), 60);
        })}
      {!hasSubtasks &&
        item("parent", t("Сделать частью задачи"), () => setView("parent"), { opens: true })}
      {item("pin", task.pinned ? t("Открепить") : t("Закрепить сверху"), () =>
        change(task.id, { pinned: !task.pinned }),
      )}
      {item("list", t("Переложить в список"), () => setView("list"), { opens: true })}
      {item("tag", t("Метки"), () => setView("tags"), { opens: true })}
      <hr className="my-1.5 border-foreground/8" />
      {startFocus && !task.done && item("focus", t("Начать фокус"), () => startFocus(task.id))}
      {item("copy", t("Сделать копию"), () => duplicate(task))}
      {item("link", t("Скопировать ссылку"), () => void copyLink(task))}
      <hr className="my-1.5 border-foreground/8" />
      {item(
        "trash",
        t("Удалить"),
        () => {
          void remove([task]);
          if (selectedId === task.id) openTask(null);
        },
        { danger: true },
      )}
    </Popover>
  );
}
