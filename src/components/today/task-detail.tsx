"use client";

import { motion } from "motion/react";
import { useEffect, useRef, type FormEvent } from "react";
import { withKeptTask, withoutTask } from "@/lib/rules/optimistic";
import type { TodayTask } from "@/lib/today/types";
import { useToday } from "./today-provider";

const AUTOSAVE_MS = 800;

/**
 * Детали задачи. На широком экране — правая колонка, на узком — панель поверх
 * списка. Заметка сохраняется сама: после паузы, при уходе с поля и при закрытии.
 */
export function TaskDetail({
  task,
  focusNote,
  onClose,
}: {
  task: TodayTask;
  focusNote: boolean;
  onClose: () => void;
}) {
  const { state, act } = useToday();
  const { canEdit } = state.tasks;
  const path = `/api/tasks/${task.id}`;
  const field = useRef<HTMLTextAreaElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const draft = useRef(task.note ?? "");
  const saved = useRef(task.note ?? "");
  const needsNote = task.isImportant && !task.done;

  const saveNote = useRef(() => {});
  useEffect(() => {
    saveNote.current = () => {
      clearTimeout(timer.current);
      const note = draft.current.trim();
      if (note === saved.current) return;
      saved.current = note;
      act("PATCH", path, { note });
    };
  });

  useEffect(() => () => saveNote.current(), []);

  useEffect(() => {
    if (focusNote) field.current?.focus();
  }, [focusNote]);

  function finish() {
    const note = draft.current.trim();
    if (!task.done && task.isImportant && !note) {
      field.current?.focus();
      field.current?.animate(
        [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 300 },
      );
      return;
    }
    clearTimeout(timer.current);
    saved.current = note;
    act("PATCH", path, { note, done: !task.done });
    if (!task.done) onClose();
  }

  function keep(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const keepReason = String(new FormData(event.currentTarget).get("reason")).trim();
    if (keepReason) act("PATCH", path, { keepReason }, withKeptTask(task.id, keepReason));
  }

  function remove() {
    // Заметку удаляемой задачи сохранять уже не нужно.
    clearTimeout(timer.current);
    saved.current = draft.current.trim();
    act("DELETE", path, undefined, withoutTask(task.id));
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
        className="fixed inset-x-0 bottom-0 z-30 flex max-h-[85dvh] flex-col gap-4 overflow-y-auto rounded-t-card border-white/10 bg-raised p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black md:inset-x-auto md:inset-y-0 md:right-0 md:max-h-none md:w-96 md:rounded-none md:border-l xl:static xl:h-full xl:w-full xl:border-0 xl:bg-transparent xl:shadow-none"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 text-xl font-bold break-words">{task.title}</h2>
          <button type="button" aria-label="Закрыть" onClick={onClose} className="btn -mt-1 px-3">
            ✕
          </button>
        </div>
        {(task.isImportant || task.carryCount > 0) && (
          <p className="flex flex-wrap gap-x-3 text-sm font-bold">
            {task.isImportant && <span className="text-primary">Важная</span>}
            {task.carryCount > 0 && (
              <span className="text-glow">Перенесена ×{task.carryCount}</span>
            )}
          </p>
        )}

        <textarea
          ref={field}
          aria-label="Что сделано"
          placeholder={needsNote ? "Что сделано? Без этого важную не закрыть" : "Что сделано"}
          rows={6}
          maxLength={2000}
          defaultValue={task.note ?? ""}
          onChange={(event) => {
            draft.current = event.target.value;
            clearTimeout(timer.current);
            timer.current = setTimeout(() => saveNote.current(), AUTOSAVE_MS);
          }}
          onBlur={() => saveNote.current()}
          className="field resize-none md:flex-1 xl:max-h-80"
        />

        {task.needsDecision && (
          <form onSubmit={keep} className="flex flex-col gap-3 rounded-control bg-glow/10 p-4">
            <p className="text-sm">
              Эта задача переезжает уже {task.carryCount}-й раз.{" "}
              {canEdit
                ? "Разбей её на части, удали или напиши, почему оставляешь."
                : "Напиши, почему оставляешь, или завтра до фиксации списка разбей её или удали."}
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
          <p className="text-sm break-words text-muted">Оставлена: {task.keepReason}</p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={finish}
            className={`btn flex-1 py-3 ${task.done ? "" : "btn-success"}`}
          >
            {task.done ? "Вернуть в работу" : "Выполнено"}
          </button>
          {canEdit && (
            <button type="button" onClick={remove} className="btn py-3 text-danger">
              Удалить
            </button>
          )}
        </div>
      </motion.aside>
    </>
  );
}
