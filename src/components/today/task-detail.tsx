"use client";

import { t } from "@/lib/i18n";
import { motion, usePresence, useReducedMotion } from "motion/react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { AutosaveField } from "@/components/autosave-field";
import { Icon, ICONS } from "@/components/icon";
import type { Point } from "@/components/popover";
import { PHONE } from "@/components/use-media";
import { useSheetDrag } from "@/components/use-sheet-drag";
import { withTask, withTaskPatch } from "@/lib/rules/optimistic";
import { FELT, REWARD, type Difficulty } from "@/lib/rules/points";
import type { TodayTask } from "@/lib/today/types";
import { Check } from "./check";
import { overdueSince } from "./lists";
import { PRIORITY_CHECK } from "./task-row";
import { DifficultyPicker } from "./difficulty";
import { cancelFly, readyToFly } from "./fly-points";
import { formatDuration } from "./format";
import { useStartFocus } from "./start-focus";
import { NoteEditor } from "./note-editor";
import { DayMenu, DifficultyMenu, ListMenu, PriorityMenu, TagMenu } from "./task-menus";
import { scheduleOf } from "./task-options";
import { TaskTell, useTaskTell } from "./task-tell";
import { TitleLinks, TitleText } from "./title-text";
import { useToday } from "./today-provider";
import { useTaskActions } from "./use-task-actions";

const GROW_MS = 300;
const FOLD_MS = 260;
const GROW_EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const WHOLE = { translate: "0 0", clipPath: "inset(0px 0px 0px 0px round 20px 20px 0px 0px)" };

/** Где на экране строка этой карточки. null — её не видно или это не телефон. */
function rowBox(id: string | undefined): DOMRect | null {
  if (!id || !window.matchMedia(PHONE).matches) return null;
  const box = document.querySelector(`li[data-tell="${id}"]`)?.getBoundingClientRect();
  return box && box.height > 8 && box.bottom > 0 && box.top < window.innerHeight - 72 ? box : null;
}

/** Карточка, от которой видно только место строки: размер не меняется, поэтому текст не тянется. */
function asRow(panel: HTMLElement, row: DOMRect): Keyframe {
  const bottom = window.innerHeight;
  const top = bottom - panel.offsetHeight;
  const right = panel.offsetWidth - row.right;
  return {
    translate: `0 ${row.top - top}px`,
    clipPath: `inset(0px ${right}px ${Math.max(0, panel.offsetHeight - row.height)}px ${row.left}px round 14px 14px 14px 14px)`,
  };
}

/**
 * Дело сбоку от списка: на компьютере выезжает справа, на телефоне снизу. Список
 * остаётся рабочим, нажатие на другое дело меняет содержимое без повторного выезда.
 */
export function TaskPeek({
  label = t("Задача"),
  from,
  wide = false,
  children,
  onClose,
}: {
  label?: string;
  /** Чья это карточка: на телефоне она вырастает из своей строки (data-tell) и сворачивается в неё. */
  from?: string;
  /** Развёрнуто поверх списка, чтобы писать на просторе. */
  wide?: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  const still = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const [present, remove] = usePresence();
  // Строка видна — карточка растёт из неё, иначе выезжает снизу, как обычно.
  const [grows] = useState(() => !still && rowBox(from) !== null);
  const [dragged, setDragged] = useState(false);
  const [folds, setFolds] = useState(false);
  const [wasPresent, setWasPresent] = useState(present);
  if (wasPresent !== present) {
    setWasPresent(present);
    // Лист утащили пальцем — он уходит вниз, туда, куда его и вели.
    setFolds(!present && !still && !dragged && rowBox(from) !== null);
  }
  useLayoutEffect(() => {
    const panel = ref.current;
    const row = grows && panel && rowBox(from);
    if (!row) return;
    panel.animate([asRow(panel, row), WHOLE], { duration: GROW_MS, easing: GROW_EASE });
    panel.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: GROW_MS * 0.7,
      delay: GROW_MS * 0.2,
      fill: "backwards",
    });
    // Только при открытии: другую задачу карточка показывает на месте.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    if (present) return;
    const panel = ref.current;
    const row = folds && panel && rowBox(from);
    if (!row) return remove?.();
    panel.firstElementChild?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FOLD_MS * 0.5,
      fill: "forwards",
    });
    const fold = panel.animate(
      [
        WHOLE,
        { ...asRow(panel, row), opacity: 1, offset: 0.8 },
        { ...asRow(panel, row), opacity: 0 },
      ],
      { duration: FOLD_MS, easing: GROW_EASE, fill: "forwards" },
    );
    fold.onfinish = () => remove?.();
    fold.oncancel = () => remove?.();
  }, [present, folds, from, remove]);
  // Выезд ведёт translate (--peek), палец — transform.
  useSheetDrag(
    ref,
    () => {
      setDragged(true);
      onClose();
    },
    "transform",
  );

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    return () => {
      // Фокус клавиатуры возвращается к строке, если не ушёл в другое место сам.
      if (panel?.contains(document.activeElement)) before?.focus({ preventScroll: true });
    };
  }, []);

  // Нажатие мимо панели закрывает её. Строки списка, меню и окна решают сами: другое дело
  // откроется на месте этого, а меню работает с тем, что открыто.
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      const panel = ref.current;
      // Скрытая на этой ширине панель (на компьютере карточка стоит рядом) ничего не закрывает.
      if (!panel?.getClientRects().length || panel.contains(target)) return;
      if (target.closest("li.row-line, [role=dialog], [role=menu], dialog, [data-keep-peek]"))
        return;
      onClose();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [onClose]);

  return (
    <>
      <motion.div
        aria-hidden
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        // Под затемнением плашки из стопки внизу не нужны (globals.css).
        data-overlay={wide ? "always" : "narrow"}
        className={`fixed inset-0 z-30 bg-shade/50 ${wide ? "" : "xl:hidden"}`}
      />
      <motion.aside
        ref={ref}
        aria-label={label}
        initial={{ "--peek": grows ? "0%" : "100%" }}
        animate={{ "--peek": "0%" }}
        exit={{ "--peek": folds ? "0%" : "100%" }}
        transition={{ duration: still ? 0 : 0.24, ease: [0.2, 0.8, 0.2, 1] }}
        className={`fixed inset-x-0 bottom-0 z-30 max-h-[88dvh] translate-y-(--peek) overflow-y-auto overscroll-contain rounded-t-card border-foreground/10 bg-raised pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-shade/60 md:top-15 md:right-0 md:left-auto md:max-h-none md:translate-x-(--peek) md:translate-y-0 md:rounded-none md:rounded-tl-card md:border-t md:border-l md:transition-[width] md:duration-240 md:ease-out xl:bg-pane ${
          wide ? "md:w-[min(100vw-5rem,60rem)]" : "md:w-md"
        }`}
      >
        {children}
      </motion.aside>
    </>
  );
}

export function TaskDetail({
  task,
  wide,
  onWide,
  onClose,
  onMenu,
}: {
  task: TodayTask;
  wide: boolean;
  onWide: () => void;
  onClose: () => void;
  onMenu: (id: string, at: Point) => void;
}) {
  const { state, act, openTask } = useToday();
  const { change: patchTask } = useTaskActions();
  const startFocus = useStartFocus();
  const tell = useTaskTell();
  const path = `/api/tasks/${task.id}`;
  const parent = state.tasks.find(({ id }) => id === task.parentId);

  const change = (patch: Partial<TodayTask>) => patchTask(task.id, patch);

  function finish() {
    if (task.done) cancelFly(task.id);
    else readyToFly(task.id);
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

  const round = "icon-btn";

  return (
    <div className="screen-in flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 p-5 md:px-8">
        <div className="-mx-2 flex items-center gap-1">
          <button
            type="button"
            aria-label={t("Закрыть")}
            title={t("Закрыть")}
            onClick={onClose}
            className={round}
          >
            <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
          </button>
          <DayMenu
            value={scheduleOf(task)}
            since={overdueSince(task, state.dayDate)}
            onChange={change}
            disabled={task.done}
          />
          {task.day && !task.done && (
            <button
              type="button"
              aria-label={t("Убрать дату")}
              title={t("Убрать дату")}
              onClick={() => change({ day: null, time: null, remind: null, repeat: null })}
              className={round}
            >
              <Icon path={ICONS.cross} className="size-4" />
            </button>
          )}
          {task.focusMinutes > 0 && (
            <span title={t("Время в фокусе")} className="ml-auto text-sm text-muted tabular-nums">
              {t("{0} в фокусе", formatDuration(task.focusMinutes))}
            </span>
          )}
          <button
            type="button"
            aria-pressed={wide}
            aria-label={wide ? t("Свернуть") : t("Развернуть")}
            title={wide ? t("Свернуть") : t("Развернуть")}
            onClick={onWide}
            className={`${round} max-md:hidden ${task.focusMinutes > 0 ? "ml-2" : "ml-auto"}`}
          >
            <Icon path={ICONS.expand} />
          </button>
        </div>

        <div data-tell={task.id} className="relative flex flex-col gap-1">
          {parent && (
            <button
              type="button"
              onClick={() => openTask(parent.id)}
              className="-ml-2 flex max-w-full items-center gap-1.5 self-start rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:bg-foreground/8 hover:text-foreground"
            >
              <Icon path={ICONS.parent} />
              <span className="truncate">{parent.title}</span>
            </button>
          )}
          <div className="flex items-start gap-3">
            <button
              type="button"
              role="checkbox"
              aria-checked={task.done}
              aria-label={t("Выполнено: {0}", task.title)}
              title={t("Выполнено +{0}", REWARD[task.difficulty].bonus)}
              onClick={finish}
              className="group/check grid h-12 shrink-0 place-items-center active:scale-90"
            >
              <Check done={task.done} round tone={PRIORITY_CHECK[task.priority]} />
            </button>
            <AutosaveField
              label={t("Название")}
              value={task.title}
              onSave={(title) => change({ title })}
              required
              maxLength={200}
              rows={1}
              className="field-sizing-content min-w-0 flex-1 resize-none bg-transparent py-2.5 text-2xl leading-tight font-bold outline-none"
            />
          </div>
          <TitleLinks title={task.title} />
          {/* Стоит в промежутке под названием и ничего не сдвигает. */}
          <TaskTell
            text={tell?.id === task.id ? tell.text : null}
            className="absolute top-full left-8.5"
          />
        </div>

        {task.needsDecision && (
          <form onSubmit={keep} className="flex flex-col gap-3 rounded-control bg-glow/10 p-4">
            <p className="text-sm">
              {t("Уже {0}-й перенос. Разбить, перенести, удалить или оставить?", task.carryCount)}
            </p>
            <input
              name="reason"
              aria-label={t("Почему оставляю")}
              placeholder={t("Почему оставляю")}
              maxLength={500}
              required
              className="field"
            />
            <button type="submit" className="btn self-start">
              {t("Оставить")}
            </button>
          </form>
        )}
        {task.keepReason && (
          <p className="text-sm break-words text-muted">{t("Оставлено: {0}", task.keepReason)}</p>
        )}
        {task.plan && (
          <AutosaveField
            label={t("План, если застрянешь")}
            value={task.plan}
            onSave={(plan) => change({ plan })}
            placeholder={t("Если застряну, то…")}
            maxLength={300}
            rows={1}
            className="field-sizing-content resize-none border-l-2 border-glow/60 bg-transparent py-1 pl-3 text-muted outline-none"
          />
        )}

        {!task.parentId && <Subtasks task={task} />}

        <NoteEditor value={task.note ?? ""} onSave={(note) => change({ note })} />

        {task.done && (
          <div className="flex flex-col gap-2 text-sm">
            <p className="text-muted">{t("Как было на деле?")}</p>
            <DifficultyPicker
              label={t("Как было на деле")}
              value={task.felt}
              options={FELT}
              onChange={(felt) => change({ felt })}
            />
          </div>
        )}
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center gap-0.5 border-t border-foreground/6 bg-raised px-3 py-2 md:px-6 xl:bg-pane">
        <PriorityMenu compact value={task.priority} onChange={(priority) => change({ priority })} />
        <DifficultyMenu
          compact
          value={task.difficulty}
          onChange={(difficulty) => change({ difficulty })}
          day={task.day}
          exceptId={task.id}
          // Иначе сложность можно было бы поднять, когда работа уже сделана.
          disabled={task.done || task.focusMinutes > 0}
        />
        <ListMenu value={task.listId} onChange={(listId) => change({ listId })} />
        <TagMenu value={task.tags} onChange={(tags) => change({ tags })} />
        <span className="ml-auto flex items-center">
          {startFocus && !task.done && (
            <button
              type="button"
              aria-label={t("Начать фокус")}
              title={t("Начать фокус")}
              onClick={() => startFocus(task.id)}
              className={`${round} text-primary`}
            >
              <Icon path={ICONS.focus} className="size-4.5" />
            </button>
          )}
          <button
            type="button"
            aria-label={t("Действия с задачей")}
            title={t("Действия")}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              onMenu(task.id, { x: box.right - 264, y: box.top - 4 });
            }}
            className={round}
          >
            <Icon path={ICONS.more} className="size-4.5 [stroke-width:1.7]" />
          </button>
        </span>
      </div>
    </div>
  );
}

function Subtasks({ task }: { task: TodayTask }) {
  const { state, act, openTask } = useToday();
  const { change } = useTaskActions();
  const subtasks = state.tasks.filter((item) => item.parentId === task.id && !item.archived);
  // Очки новой подзадачи: последний выбор остаётся, чтобы не менять у каждой.
  const [points, setPoints] = useState<Difficulty>("easy");

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("subtask")).trim();
    if (!title) return;
    const subtask = {
      id: crypto.randomUUID(),
      title,
      difficulty: points,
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
    <section aria-label={t("Подзадачи")} className="rounded-control bg-foreground/4 px-3 py-1.5">
      {subtasks.length > 0 && (
        <h3 className="flex items-baseline gap-2 pt-1.5 pb-1 text-sm font-bold">
          {t("Подзадачи")}
          <span className="font-normal text-muted tabular-nums">
            {subtasks.filter(({ done }) => done).length}/{subtasks.length}
          </span>
        </h3>
      )}
      <ul className="-mx-2.5">
        {subtasks.map((item) => {
          // Прошлые дни закрыты, их подзадачи видны только для счёта.
          const past = item.day !== null && item.day < state.dayDate;
          return (
            <li key={item.id} className="flex items-center rounded-lg hover:bg-foreground/5">
              <button
                type="button"
                role="checkbox"
                aria-checked={item.done}
                aria-label={item.title}
                disabled={past}
                onClick={() => act("PATCH", `/api/tasks/${item.id}`, { done: !item.done })}
                className="group/check grid h-9 w-10 shrink-0 place-items-center active:scale-90"
              >
                <Check round small done={item.done} />
              </button>
              <button
                type="button"
                disabled={past}
                onClick={() => openTask(item.id)}
                className="min-w-0 flex-1 py-1.5 pr-3 text-left text-base"
              >
                <span data-done={item.done} className="strike break-words">
                  <TitleText title={item.title} />
                </span>
              </button>
              {/* Очки меняются прямо здесь, без захода в каждую подзадачу. */}
              <span className="pr-1.5">
                <DifficultyMenu
                  compact
                  small
                  value={item.difficulty}
                  onChange={(difficulty) => change(item.id, { difficulty })}
                  day={item.day}
                  exceptId={item.id}
                  disabled={past || item.done || item.focusMinutes > 0}
                />
              </span>
            </li>
          );
        })}
      </ul>
      {!task.done && (
        <form onSubmit={add} className="flex items-center gap-3">
          <span aria-hidden className="grid w-5 place-items-center text-muted">
            <Icon path={ICONS.plus} />
          </span>
          <input
            name="subtask"
            aria-label={t("Новая подзадача")}
            placeholder={t("Добавить подзадачу")}
            maxLength={200}
            autoComplete="off"
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none placeholder:text-muted"
          />
          <span className="-mr-1">
            <DifficultyMenu compact small value={points} onChange={setPoints} day={task.day} />
          </span>
        </form>
      )}
    </section>
  );
}
