"use client";

import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type FormEvent } from "react";
import { withFelt, withFocusStarted, withKeptTask, withoutTask } from "@/lib/rules/optimistic";
import { REWARD } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { DIFFICULTY, DifficultyPicker } from "./difficulty";
import { formatDuration } from "./format";
import { useToday } from "./today-provider";

const AUTOSAVE_MS = 800;
const DEFAULT_FOCUS = 25;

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
  const router = useRouter();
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

  const { bonus, minFocus } = REWARD[task.difficulty];

  function startFocus() {
    const id = crypto.randomUUID();
    act(
      "POST",
      "/api/focus",
      { action: "start", id, taskId: task.id, plannedMinutes: DEFAULT_FOCUS },
      withFocusStarted(id, task.id, DEFAULT_FOCUS, Date.parse(state.serverTime)),
    );
    router.push("/focus");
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
        <p className="flex flex-wrap gap-x-3 text-sm font-bold">
          <span className={DIFFICULTY[task.difficulty].tone}>
            {DIFFICULTY[task.difficulty].label}
          </span>
          {task.carryCount > 0 && <span className="text-glow">Перенесена ×{task.carryCount}</span>}
        </p>
        {task.plan && (
          <p className="rounded-control bg-primary/10 px-4 py-3 text-sm break-words">
            <span className="font-bold text-primary">Если застряну:</span> {task.plan}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 rounded-control bg-white/5 px-4 py-3 text-sm">
          <p>
            <span className="font-mono font-bold tabular-nums">
              {formatDuration(task.focusMinutes)}
            </span>{" "}
            в фокусе
            <span className="block text-xs text-muted">
              {task.focusMinutes >= minFocus
                ? `За завершение +${bonus}`
                : `С ${formatDuration(minFocus)} фокуса завершение даст +${bonus}`}
            </span>
          </p>
          {!task.done && !state.focus.active && !state.session && (
            <button type="button" onClick={startFocus} className="btn btn-primary shrink-0 px-3 py-2">
              ▶ Фокус
            </button>
          )}
        </div>

        <textarea
          ref={field}
          aria-label="Что сделано"
          placeholder={needsNote ? "Что сделано? Без этого сложное дело не закрыть" : "Что сделано"}
          rows={4}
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

        {task.done && (
          <div className="flex flex-col gap-2 text-sm">
            <p className="text-muted">Как было на деле? Поможет оценивать точнее</p>
            <DifficultyPicker
              label="Как было на деле"
              value={task.felt}
              onChange={(felt) => act("PATCH", path, { felt }, withFelt(task.id, felt))}
            />
          </div>
        )}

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
