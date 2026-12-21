"use client";

import { plural, t } from "@/lib/i18n";
import { DockItem } from "@/components/shell/dock";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { weekStart } from "@/lib/rules/progress";
import { PRIORITIES } from "@/lib/rules/tasks";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { Flag, PRIORITY } from "./task-menus";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import { DIFFICULTIES } from "@/lib/rules/points";
import { DatePicker, ListOptions } from "./task-options";
import { useToday } from "./today-provider";
import { useArchive } from "./use-archive";
import { useTaskActions } from "./use-task-actions";

/** Меню для нескольких выбранных дел: всё применяется ко всем сразу. */
export function BulkMenu({ at, onClose }: { at: Point; onClose: () => void }) {
  const { state, act, picked, setPicked, removeTask } = useToday();
  const { change } = useTaskActions();
  const { archive } = useArchive();
  const [view, setView] = useState<"date" | "list" | null>(null);
  const tasks = state.tasks.filter(({ id }) => picked.includes(id));
  const today = state.dayDate;
  const open = tasks.filter(({ done }) => !done);

  const finish = () => {
    setPicked([]);
    onClose();
  };
  const set = (patch: Partial<TodayTask>, only = tasks) => {
    for (const task of only) change(task.id, patch);
    finish();
  };

  if (view) {
    return (
      <Popover label={t("Выбрано: {0}", tasks.length)} at={at} onClose={onClose}>
        <button
          type="button"
          onClick={() => setView(null)}
          className="mb-1 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold text-muted hover:text-foreground"
        >
          <Icon path={ICONS.back} />
          {view === "date" ? t("Дата") : t("Список")}
        </button>
        {view === "date" && <DatePicker value={{ day: null }} onPick={(day) => set(day, open)} />}
        {view === "list" && <ListOptions value={null} onPick={(listId) => set({ listId })} />}
      </Popover>
    );
  }

  const dates: [keyof typeof ICONS, string, string][] = [
    ["sun", t("Сегодня"), today],
    ["sunrise", t("Завтра"), addDays(today, 1)],
    ["nextWeek", t("Пн"), addDays(weekStart(today), 7)],
  ];

  return (
    <Popover label={t("Выбрано: {0}", tasks.length)} at={at} onClose={onClose}>
      <p className="px-1.5 pt-1 pb-2 text-sm font-bold">
        {t("Выбрано {0}", plural(tasks.length, "задача|задачи|задач"))}
      </p>
      {open.length > 0 && (
        <section aria-label={t("Когда")} className="px-1.5 pb-1">
          <div className="mb-2.5 flex h-6 items-center justify-between">
            <h3 className="text-[0.8125rem] font-bold">{t("Когда")}</h3>
            <button
              type="button"
              onClick={() => set({ day: null, time: null, remind: null, repeat: null }, open)}
              className="-mr-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-muted transition-colors hover:bg-white/8 hover:text-foreground"
            >
              {t("Без даты")}
            </button>
          </div>
          <div role="group" aria-label={t("Дата")} className="grid grid-cols-4 gap-1.5">
            {dates.map(([icon, label, day]) => (
              <button
                key={icon}
                type="button"
                onClick={() => set({ day }, open)}
                className="flex flex-col items-center gap-1 rounded-xl bg-white/4 py-2 text-[0.6875rem] font-semibold text-muted transition-colors hover:bg-white/8 hover:text-foreground"
              >
                <Icon path={ICONS[icon]} className="size-5" />
                {label}
              </button>
            ))}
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
              onClick={() => set({ priority })}
              className="grid flex-1 place-items-center rounded-[0.6rem] py-1.5 transition-colors hover:bg-white/8"
            >
              <Flag priority={priority} />
            </button>
          ))}
        </div>
      </section>
      {state.prefs.pointsMode === "points" && open.length > 0 && (
        <section aria-label={t("Очки")} className="px-1.5 pt-2 pb-1">
          <h3 className="mb-2 text-[0.8125rem] font-bold">{t("Очки")}</h3>
          <div role="group" aria-label={t("Очки")} className="flex rounded-xl bg-white/4 p-0.5">
            {DIFFICULTIES.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                title={DIFFICULTY[difficulty].label}
                aria-label={DIFFICULTY[difficulty].label}
                onClick={() => set({ difficulty }, open)}
                className="grid flex-1 place-items-center rounded-[0.6rem] py-1.5 transition-colors hover:bg-white/8"
              >
                <DifficultyMark difficulty={difficulty} />
              </button>
            ))}
          </div>
        </section>
      )}
      <hr className="my-1.5 border-white/8" />
      {open.length > 0 && (
        <MenuItem
          selected={false}
          onSelect={() => {
            for (const task of open) act("PATCH", `/api/tasks/${task.id}`, { done: true });
            finish();
          }}
        >
          <Icon path={ICONS.check} className="size-4.5 text-muted" />
          {t("Сделано")}
        </MenuItem>
      )}
      <MenuItem selected={false} onSelect={() => setView("list")}>
        <Icon path={ICONS.list} className="size-4.5 text-muted" />
        <span className="flex-1">{t("Переложить в список")}</span>
        <Icon path={ICONS.next} className="size-3.5 text-muted" />
      </MenuItem>
      <MenuItem
        selected={false}
        onSelect={() => {
          for (const task of tasks) void archive(task);
          finish();
        }}
      >
        <Icon path={ICONS.archive} className="size-4.5 text-muted" />
        {t("В архив")}
      </MenuItem>
      <MenuItem
        selected={false}
        onSelect={() => {
          for (const task of tasks) removeTask(task.id, task.title);
          finish();
        }}
      >
        <Icon path={ICONS.trash} className="size-4.5 text-danger" />
        <span className="text-danger">{t("Удалить")}</span>
      </MenuItem>
    </Popover>
  );
}

/** Плашка снизу, пока выбрано несколько дел: сколько, действия и снять выбор. */
export function PickedBar({ onMenu }: { onMenu: (at: Point) => void }) {
  const { picked, setPicked } = useToday();
  return (
    <DockItem order="picked" className="max-md:items-center">
      <AnimatePresence>
        {picked.length > 0 && (
          <motion.div
            data-keep-peek
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18 }}
            className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-raised py-1.5 pr-1.5 pl-4 shadow-2xl shadow-black/60 md:bottom-8"
          >
            <span className="pr-2 text-sm font-bold tabular-nums">
              {t("Выбрано {0}", plural(picked.length, "задача|задачи|задач"))}
            </span>
            <button
              type="button"
              onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                onMenu({ x: box.left, y: box.top - 8 });
              }}
              className="btn btn-primary px-3 py-1.5 text-sm"
            >
              {t("Действия")}
            </button>
            <button
              type="button"
              aria-label={t("Снять выбор")}
              title={t("Снять выбор")}
              onClick={() => setPicked([])}
              className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/8 hover:text-foreground"
            >
              <Icon path={ICONS.close} className="size-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </DockItem>
  );
}
