"use client";

import { motion } from "motion/react";
import type { FormEvent } from "react";
import { AutosaveField } from "@/components/autosave-field";
import { withTaskPatch } from "@/lib/rules/optimistic";
import { REWARD } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { DifficultyPicker } from "./difficulty";
import { formatDuration } from "./format";
import { useStartFocus } from "./start-focus";
import { DayMenu, DifficultyMenu, PriorityMenu } from "./task-menus";
import { useToday } from "./today-provider";
import { useArchive } from "./use-archive";

/** Детали дела. На широком экране — правая колонка, на узком — панель поверх списка. */
export function TaskDetail({ task, onClose }: { task: TodayTask; onClose: () => void }) {
  const { act, removeTask } = useToday();
  const startFocus = useStartFocus();
  const { archive } = useArchive();
  const path = `/api/tasks/${task.id}`;
  const { bonus, rate } = REWARD[task.difficulty];

  const change = (patch: Partial<TodayTask>) => act("PATCH", path, patch, withTaskPatch(task.id, patch));

  function finish() {
    act("PATCH", path, { done: !task.done });
    if (!task.done) onClose();
  }

  function keep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keepReason = String(new FormData(event.currentTarget).get("reason")).trim();
    if (!keepReason) return;
    act(
      "PATCH",
      path,
      { keepReason },
      withTaskPatch(task.id, { keepReason, needsDecision: false }),
    );
  }

  function remove() {
    removeTask(task.id, task.title);
    onClose();
  }

  return (
    <>
      <motion.div
        aria-hidden
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-30 bg-black/50 xl:hidden"
      />
      <motion.aside
        aria-label="Детали задачи"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24, transition: { duration: 0.12 } }}
        className="fixed inset-x-0 bottom-0 z-30 flex max-h-[85dvh] flex-col gap-4 overflow-y-auto overscroll-contain rounded-t-card border-white/10 bg-raised p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black md:inset-x-auto md:inset-y-0 md:right-0 md:max-h-none md:w-96 md:rounded-none md:border-l xl:static xl:h-full xl:w-full xl:border-0 xl:bg-transparent xl:shadow-none"
      >
        <div className="flex items-start gap-3">
          <AutosaveField
            label="Название"
            value={task.title}
            onSave={(title) => change({ title })}
            required
            maxLength={200}
            rows={1}
            className="field-sizing-content min-w-0 flex-1 resize-none rounded-lg bg-transparent py-1 text-xl font-bold outline-none focus:bg-white/5"
          />
          <button type="button" aria-label="Закрыть" onClick={onClose} className="btn px-3">
            ✕
          </button>
        </div>

        <div className="-mx-2.5 flex flex-wrap">
          <DayMenu value={task.day} onChange={(day) => change({ day })} disabled={task.done} />
          <PriorityMenu value={task.priority} onChange={(priority) => change({ priority })} />
          <DifficultyMenu
            value={task.difficulty}
            onChange={(difficulty) => change({ difficulty })}
            day={task.day}
            exceptId={task.id}
            // Иначе сложность можно было бы поднять, когда работа уже сделана.
            disabled={task.done || task.focusMinutes > 0}
          />
        </div>

        <div className="flex items-center justify-between gap-3 rounded-control bg-white/5 px-4 py-3 text-sm">
          <p>
            <span className="font-mono font-bold tabular-nums">
              {formatDuration(task.focusMinutes)}
            </span>{" "}
            в фокусе
            <span className="block text-xs text-muted">
              +{Math.round(60 * rate)} очков за час
            </span>
          </p>
          {startFocus && !task.done && (
            <button
              type="button"
              onClick={() => startFocus(task.id)}
              className="btn btn-primary shrink-0 px-3 py-2"
            >
              ▶ Фокус
            </button>
          )}
        </div>

        <AutosaveField
          label="Заметка"
          value={task.note ?? ""}
          onSave={(note) => act("PATCH", path, { note })}
          placeholder="Заметка"
          maxLength={2000}
          rows={4}
          className="field resize-none md:flex-1 xl:max-h-72"
        />
        {task.difficulty === "hard" && !task.done && (
          <AutosaveField
            label="План, если застрянешь"
            value={task.plan ?? ""}
            onSave={(plan) => change({ plan })}
            placeholder="Если застряну, то…"
            maxLength={300}
            rows={2}
            className="field shrink-0 resize-none"
          />
        )}

        {task.done && (
          <div className="flex flex-col gap-2 text-sm">
            <p className="text-muted">
              Как было на деле?
            </p>
            <DifficultyPicker
              label="Как было на деле"
              value={task.felt}
              onChange={(felt) => change({ felt })}
            />
          </div>
        )}

        {task.needsDecision && (
          <form onSubmit={keep} className="flex flex-col gap-3 rounded-control bg-glow/10 p-4">
            <p className="text-sm">
              Уже {task.carryCount}-й перенос. Разбить, перенести, удалить или оставить?
            </p>
            <input
              name="reason"
              aria-label="Почему оставляю"
              placeholder="Почему оставляю"
              maxLength={500}
              required
              className="field"
            />
            <button type="submit" className="btn self-start">
              Оставить
            </button>
          </form>
        )}
        {task.keepReason && (
          <p className="text-sm break-words text-muted">Оставлено: {task.keepReason}</p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={finish}
            className={`btn min-w-0 flex-1 px-2 py-3 ${task.done ? "" : "btn-success"}`}
          >
            {task.done ? "Вернуть в работу" : `Выполнено +${bonus}`}
          </button>
          <button
            type="button"
            onClick={() => {
              void archive(task);
              onClose();
            }}
            className="btn px-3 py-3 whitespace-nowrap"
          >
            В архив
          </button>
          <button type="button" onClick={remove} className="btn px-3 py-3 text-danger">
            Удалить
          </button>
        </div>
      </motion.aside>
    </>
  );
}
