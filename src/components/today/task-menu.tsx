"use client";

import { t } from "@/lib/i18n";
import { useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { PRIORITIES } from "@/lib/rules/tasks";
import { weekStart } from "@/lib/rules/progress";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { useStartFocus } from "./start-focus";
import { Flag, PRIORITY } from "./task-menus";
import { DatePicker, ListOptions, ParentOptions, TagOptions, scheduleOf } from "./task-options";
import { useToday } from "./today-provider";
import { useArchive } from "./use-archive";
import { useTaskActions } from "./use-task-actions";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { DIFFICULTIES } from "@/lib/rules/points";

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
};
type View = keyof typeof VIEWS;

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
  const dates: [keyof typeof ICONS, string, string][] = [
    ["sun", t("Сегодня"), today],
    ["sunrise", t("Завтра"), addDays(today, 1)],
    ["nextWeek", t("Пн"), addDays(weekStart(today), 7)],
  ];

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
        <section aria-label={t("Когда")} className="px-1.5 pt-1.5 pb-1">
          <div className="mb-2.5 flex h-6 items-center justify-between">
            <h3 className="text-[0.8125rem] font-bold">{t("Когда")}</h3>
            {task.day && (
              <button
                type="button"
                onClick={() => set({ day: null, time: null, remind: null, repeat: null })}
                className="-mr-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-muted transition-colors hover:bg-white/8 hover:text-foreground"
              >
                {t("Без даты")}
              </button>
            )}
          </div>
          <div role="group" aria-label={t("Дата")} className="grid grid-cols-4 gap-1.5">
            {dates.map(([icon, label, day]) => {
              const picked = task.day === day;
              return (
                <button
                  key={icon}
                  type="button"
                  aria-pressed={picked}
                  onClick={() => set({ day })}
                  className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[0.6875rem] font-semibold transition-colors ${
                    picked
                      ? "bg-primary/22 text-foreground"
                      : "bg-white/4 text-muted hover:bg-white/8 hover:text-foreground"
                  }`}
                >
                  <Icon path={ICONS[icon]} className={`size-5 ${picked ? "text-primary" : ""}`} />
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setView("date")}
              className="flex flex-col items-center gap-1 rounded-xl bg-white/4 py-2 text-[0.6875rem] font-semibold text-muted transition-colors hover:bg-white/8 hover:text-foreground"
            >
              <Icon path={ICONS.calendar} className="size-5" />
              {t("Своя")}
            </button>
          </div>
        </section>
      )}
      <section aria-label={t("Приоритет")} className="px-1.5 pt-2 pb-1">
        <h3 className="mb-2 text-[0.8125rem] font-bold">{t("Приоритет")}</h3>
        <div role="group" aria-label={t("Приоритет")} className="flex rounded-xl bg-white/4 p-0.5">
          {PRIORITIES.map((priority) => (
            <button
              key={priority}
              type="button"
              title={PRIORITY[priority].label}
              aria-pressed={task.priority === priority}
              onClick={() => set({ priority })}
              className="grid flex-1 place-items-center rounded-[0.6rem] py-1.5 transition-colors hover:bg-white/8 aria-pressed:bg-white/12 aria-pressed:shadow-sm"
            >
              <Flag priority={priority} />
            </button>
          ))}
        </div>
      </section>
      {/* Очки — как у нескольких дел: в одно нажатие. После начала работы сложность не меняют. */}
      {state.prefs.pointsMode === "points" && !task.done && task.focusMinutes === 0 && (
        <section aria-label={t("Очки")} className="px-1.5 pt-2 pb-1">
          <h3 className="mb-2 text-[0.8125rem] font-bold">{t("Очки")}</h3>
          <div role="group" aria-label={t("Очки")} className="flex rounded-xl bg-white/4 p-0.5">
            {DIFFICULTIES.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                title={DIFFICULTY[difficulty].label}
                aria-label={DIFFICULTY[difficulty].label}
                aria-pressed={task.difficulty === difficulty}
                onClick={() => set({ difficulty })}
                className="grid flex-1 place-items-center rounded-[0.6rem] py-1.5 transition-colors hover:bg-white/8 aria-pressed:bg-white/12 aria-pressed:shadow-sm"
              >
                <DifficultyMark difficulty={difficulty} />
              </button>
            ))}
          </div>
        </section>
      )}
      <hr className="my-1.5 border-white/8" />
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
