"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { AutosaveField } from "@/components/autosave-field";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import { withTask, withTaskPatch } from "@/lib/rules/optimistic";
import { REWARD } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { DifficultyPicker } from "./difficulty";
import { formatDuration } from "./format";
import { useStartFocus } from "./start-focus";
import { DayMenu, DifficultyMenu, ListMenu, PriorityMenu, TagMenu } from "./task-menus";
import { useToday } from "./today-provider";
import { useTaskActions } from "./use-task-actions";

/**
 * Дело сбоку от списка: на компьютере выезжает справа, на телефоне снизу. Список
 * остаётся рабочим, нажатие на другое дело меняет содержимое без повторного выезда.
 */
export function TaskPeek({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const still = useReducedMotion();
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    return () => {
      // Фокус клавиатуры возвращается к строке, если не ушёл в другое место сам.
      if (panel?.contains(document.activeElement)) before?.focus({ preventScroll: true });
    };
  }, []);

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
        ref={ref}
        aria-label="Дело"
        initial={{ "--peek": "100%" }}
        animate={{ "--peek": "0%" }}
        exit={{ "--peek": "100%" }}
        transition={{ duration: still ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] }}
        className="fixed inset-x-0 bottom-0 z-30 max-h-[88dvh] translate-y-(--peek) overflow-y-auto overscroll-contain rounded-t-card border-white/10 bg-raised pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-black/60 md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-md md:translate-x-(--peek) md:translate-y-0 md:rounded-none md:border-l xl:bg-pane"
      >
        {children}
      </motion.aside>
    </>
  );
}

function Property({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex min-h-9 items-center">
      <dt className="w-28 shrink-0 text-sm text-muted">{name}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

export function TaskDetail({
  task,
  onClose,
  onMenu,
}: {
  task: TodayTask;
  onClose: () => void;
  onMenu: (id: string, at: Point) => void;
}) {
  const { state, act, openTask } = useToday();
  const { change: patchTask } = useTaskActions();
  const startFocus = useStartFocus();
  const path = `/api/tasks/${task.id}`;
  const { bonus, rate } = REWARD[task.difficulty];
  const parent = state.tasks.find(({ id }) => id === task.parentId);

  const change = (patch: Partial<TodayTask>) => patchTask(task.id, patch);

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

  const round =
    "grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground";

  return (
    <div className="screen-in flex flex-col gap-5 p-5 md:px-8">
      <div className="-mx-2 flex items-center gap-1">
        <button type="button" aria-label="Закрыть" title="Закрыть" onClick={onClose} className={round}>
          <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
        </button>
        {parent && (
          <button
            type="button"
            onClick={() => openTask(parent.id)}
            className="flex min-w-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-muted transition-colors hover:bg-white/7 hover:text-foreground"
          >
            <Icon path={ICONS.parent} />
            <span className="truncate">{parent.title}</span>
          </button>
        )}
        <button
          type="button"
          aria-label="Действия с делом"
          title="Действия"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            onMenu(task.id, { x: box.right - 264, y: box.bottom + 4 });
          }}
          className={`${round} ml-auto`}
        >
          <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
        </button>
      </div>

      <AutosaveField
        label="Название"
        value={task.title}
        onSave={(title) => change({ title })}
        required
        maxLength={200}
        rows={1}
        className="-mx-2 field-sizing-content resize-none rounded-lg bg-transparent px-2 py-1 text-2xl font-bold outline-none focus:bg-white/5"
      />

      <dl className="flex flex-col">
        <Property name="Дата">
          <DayMenu value={task.day} onChange={(day) => change({ day })} disabled={task.done} />
        </Property>
        <Property name="Приоритет">
          <PriorityMenu
            empty="Нет"
            value={task.priority} onChange={(priority) => change({ priority })} />
        </Property>
        <Property name="Сложность">
          <DifficultyMenu
            value={task.difficulty}
            onChange={(difficulty) => change({ difficulty })}
            day={task.day}
            exceptId={task.id}
            // Иначе сложность можно было бы поднять, когда работа уже сделана.
            disabled={task.done || task.focusMinutes > 0}
          />
        </Property>
        <Property name="Список">
          <ListMenu value={task.listId} onChange={(listId) => change({ listId })} />
        </Property>
        <Property name="Метки">
          <TagMenu value={task.tags} onChange={(tags) => change({ tags })} />
        </Property>
        <Property name="Фокус">
          <div className="flex items-center justify-between gap-3 pl-2.5 text-sm">
            <p>
              <span className="font-mono font-bold tabular-nums">
                {formatDuration(task.focusMinutes)}
              </span>
              <span className="text-muted"> · +{Math.round(60 * rate)} в час</span>
            </p>
            {startFocus && !task.done && (
              <button
                type="button"
                onClick={() => startFocus(task.id)}
                className="btn px-3 py-1.5 text-primary"
              >
                Начать
              </button>
            )}
          </div>
        </Property>
      </dl>

      {!task.parentId && <Subtasks task={task} />}

      <AutosaveField
        label="Заметка"
        value={task.note ?? ""}
        onSave={(note) => act("PATCH", path, { note })}
        placeholder="Заметка"
        maxLength={2000}
        rows={5}
        className="field field-sizing-content min-h-32 resize-none"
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
          <p className="text-muted">Как было на деле?</p>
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

      <button type="button" onClick={finish} className={`btn py-3 ${task.done ? "" : "btn-success"}`}>
        {task.done ? "Вернуть в работу" : `Выполнено +${bonus}`}
      </button>
    </div>
  );
}

function Subtasks({ task }: { task: TodayTask }) {
  const { state, act, openTask } = useToday();
  const subtasks = state.tasks.filter((item) => item.parentId === task.id && !item.archived);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("subtask")).trim();
    if (!title) return;
    const subtask = {
      id: crypto.randomUUID(),
      title,
      difficulty: "easy" as const,
      priority: 0 as const,
      day: task.day,
      listId: task.listId,
      parentId: task.id,
    };
    act("POST", "/api/tasks", subtask, withTask(subtask));
    form.reset();
  }

  if (task.done && subtasks.length === 0) return null;
  return (
    <section aria-label="Подзадачи" className="flex flex-col">
      <h3 className="flex justify-between text-sm font-bold text-muted">
        Подзадачи
        {subtasks.length > 0 && (
          <span className="font-mono tabular-nums">
            {subtasks.filter(({ done }) => done).length}/{subtasks.length}
          </span>
        )}
      </h3>
      <ul className="-mx-2">
        {subtasks.map((item) => {
          // Прошлые дни закрыты, их подзадачи видны только для счёта.
          const past = item.day !== null && item.day < state.dayDate;
          return (
            <li key={item.id} className="flex items-center rounded-lg hover:bg-white/5">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={item.title}
                disabled={past}
                onClick={() => act("PATCH", `/api/tasks/${item.id}`, { done: !item.done })}
                className="group/check grid size-10 shrink-0 place-items-center active:scale-90"
              >
                <Check done={item.done} />
              </button>
              <button
                type="button"
                disabled={past}
                onClick={() => openTask(item.id)}
                className="min-w-0 flex-1 py-2 pr-2 text-left"
              >
                <span data-done={item.done} className="strike break-words">
                  {item.title}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {!task.done && (
        <form onSubmit={add}>
          <input
            name="subtask"
            aria-label="Новая подзадача"
            placeholder="+ Подзадача"
            maxLength={200}
            autoComplete="off"
            enterKeyHint="done"
            className="-mx-2 w-[calc(100%+1rem)] rounded-lg bg-transparent px-2.5 py-2 outline-none focus:bg-white/5"
          />
        </form>
      )}
    </section>
  );
}
