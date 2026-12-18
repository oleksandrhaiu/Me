"use client";

import { t } from "@/lib/i18n";
import { useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { PRIORITIES } from "@/lib/rules/tasks";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { useStartFocus } from "./start-focus";
import { Flag, PRIORITY } from "./task-menus";
import { DatePicker, ListOptions, ParentOptions, TagOptions } from "./task-options";
import { useToday } from "./today-provider";
import { useArchive } from "./use-archive";
import { useTaskActions } from "./use-task-actions";

const VIEWS = {
  get date() {
    return t("Дата");
  },
  get parent() {
    return t("Часть дела");
  },
  get list() {
    return t("Список");
  },
  get tags() {
    return t("Метки");
  },
};
type View = keyof typeof VIEWS;

const CHIP =
  "flex-1 rounded-lg px-2 py-2 text-sm font-semibold transition-colors aria-pressed:bg-primary/25";

/** Всё, что можно сделать с делом: по правой кнопке мыши или по «⋯». */
export function TaskMenu({
  task,
  at,
  onClose,
}: {
  task: TodayTask;
  at: Point;
  onClose: () => void;
}) {
  const { state, removeTask, selectedId, openTask } = useToday();
  const { change, duplicate, copyLink } = useTaskActions();
  const { archive } = useArchive();
  const startFocus = useStartFocus();
  const [view, setView] = useState<View | null>(null);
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
        <button
          type="button"
          onClick={() => setView(null)}
          className="mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold text-muted hover:text-foreground"
        >
          <Icon path={ICONS.back} />
          {VIEWS[view]}
        </button>
        {view === "date" && <DatePicker value={task.day} onPick={(day) => set({ day })} />}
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
        <div role="group" aria-label={t("Дата")} className="flex gap-1">
          {(
            [
              [t("Сегодня"), today],
              [t("Завтра"), addDays(today, 1)],
            ] as const
          ).map(([label, day]) => (
            <button
              key={label}
              type="button"
              aria-pressed={task.day === day}
              onClick={() => set({ day })}
              className={`${CHIP} bg-white/5 hover:bg-white/10`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setView("date")}
            className={`${CHIP} flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10`}
          >
            <Icon path={ICONS.calendar} />
            {t("Ещё")}
          </button>
        </div>
      )}
      <div role="group" aria-label={t("Приоритет")} className="mt-1 flex gap-1">
        {PRIORITIES.map((priority) => (
          <button
            key={priority}
            type="button"
            title={PRIORITY[priority].label}
            aria-pressed={task.priority === priority}
            onClick={() => set({ priority })}
            className={`${CHIP} grid place-items-center hover:bg-white/10`}
          >
            <Flag priority={priority} />
          </button>
        ))}
      </div>
      <hr className="my-1.5 border-white/8" />
      {!task.parentId &&
        !task.done &&
        item("subtask", t("Добавить подзадачу"), () => {
          openTask(task.id);
          // Поле появится вместе с панелью дела.
          setTimeout(() => document.querySelector<HTMLInputElement>("[name=subtask]")?.focus(), 60);
        })}
      {!hasSubtasks &&
        item("parent", t("Сделать частью дела"), () => setView("parent"), { opens: true })}
      {item("pin", task.pinned ? t("Открепить") : t("Закрепить сверху"), () =>
        change(task.id, { pinned: !task.pinned }),
      )}
      {item("list", t("Переложить в список"), () => setView("list"), { opens: true })}
      {item("tag", t("Метки"), () => setView("tags"), { opens: true })}
      <hr className="my-1.5 border-white/8" />
      {startFocus && !task.done && item("focus", t("Начать фокус"), () => startFocus(task.id))}
      {item("copy", t("Сделать копию"), () => duplicate(task))}
      {item("link", t("Скопировать ссылку"), () => void copyLink(task))}
      <hr className="my-1.5 border-white/8" />
      {item("archive", t("В архив"), () => {
        void archive(task);
        if (selectedId === task.id) openTask(null);
      })}
      {item(
        "trash",
        t("Удалить"),
        () => {
          removeTask(task.id, task.title);
          if (selectedId === task.id) openTask(null);
        },
        { danger: true },
      )}
    </Popover>
  );
}
