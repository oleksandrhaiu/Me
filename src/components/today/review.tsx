"use client";

import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { Unfold } from "@/components/unfold";
import { t } from "@/lib/i18n";
import { MIN_REVIEW, verdictOf, type Verdict } from "@/lib/rules/review";
import { addDays } from "@/lib/rules/time";
import type { TodayTask } from "@/lib/today/types";
import { DifficultyMark } from "./difficulty";
import { formatShortDay } from "./format";
import { ListMark } from "./list-mark";
import { overdueSince } from "./lists";
import { GAP } from "./task-list";
import { useToday } from "./today-provider";
import { useSidebar } from "./use-sidebar";
import { useTaskActions } from "./use-task-actions";
import { useTrash } from "./use-trash";

/** Просроченные задачи, самые давние первыми. Подзадача идёт вместе с главной. */
function useOverdue(): TodayTask[] {
  const { tasks, dayDate } = useToday().state;
  const late = tasks.filter((task) => !task.archived && overdueSince(task, dayDate));
  const ids = new Set(late.map(({ id }) => id));
  const since = (task: TodayTask) => overdueSince(task, dayDate) ?? "";
  return late
    .filter(({ parentId }) => !parentId || !ids.has(parentId))
    .toSorted((a, b) => Number(since(a) > since(b)) - Number(since(a) < since(b)));
}

/**
 * Тихая строка над «Сегодня»: просроченных накопилось — их можно быстро разобрать по одной.
 * «Не предлагать» выключает её совсем, вернуть можно в настройках «Задачи».
 */
export function ReviewRow() {
  const { state, showToast, hideToast } = useToday();
  const { setExtra } = useSidebar();
  const late = useOverdue();
  // Пока разбор открыт, список задач в нём не меняется.
  const [picked, setPicked] = useState<TodayTask[] | null>(null);

  function turnOff() {
    setExtra("extra:review", false);
    showToast({
      id: "review",
      title: t("Разбор выключен"),
      body: t("Вернуть — в настройках"),
      undo: () => {
        hideToast("review");
        setExtra("extra:review", true);
      },
    });
  }

  const offered = late.length >= MIN_REVIEW && state.sidebar.show["extra:review"] !== "never";
  return (
    <>
      <Unfold show={offered} gap={GAP}>
        <div className="-my-1 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => setPicked(late)}
            className="flex min-h-11 min-w-0 items-center gap-2 text-sm font-semibold text-primary"
          >
            <Icon path={ICONS.stack} className="size-4.5" />
            <span className="truncate">{t("Разобрать просроченное")}</span>
            <span className="font-normal text-muted tabular-nums">{late.length}</span>
          </button>
          <button
            type="button"
            onClick={turnOff}
            className="min-h-11 shrink-0 px-1 text-xs text-muted transition-colors hover:text-foreground"
          >
            {t("Не предлагать")}
          </button>
        </div>
      </Unfold>
      {picked && <Review tasks={picked} onClose={() => setPicked(null)} />}
    </>
  );
}

const CHOICES: { key: Verdict; icon: string; label: () => string; tone: string }[] = [
  {
    key: "tomorrow",
    icon: ICONS.calendar,
    label: () => t("Завтра"),
    tone: "bg-foreground/8 text-foreground",
  },
  {
    key: "trash",
    icon: ICONS.trash,
    label: () => t("В корзину"),
    tone: "bg-danger/15 text-danger",
  },
  { key: "done", icon: ICONS.check, label: () => t("Сделана"), tone: "bg-done/15 text-done" },
  {
    key: "today",
    icon: ICONS.sun,
    label: () => t("Сегодня"),
    tone: "bg-primary text-background",
  },
];
const KEYS: Record<string, Verdict> = {
  ArrowLeft: "tomorrow",
  ArrowRight: "today",
  ArrowDown: "trash",
  Enter: "done",
};
/** Куда улетает карточка. */
const AWAY: Record<Verdict, { x?: number; y?: number; scale?: number }> = {
  today: { x: 480 },
  tomorrow: { x: -480 },
  trash: { y: 520 },
  done: { scale: 0.8 },
};

/** Просроченное по одной карточке: смахнул или нажал кнопку — следующая. */
function Review({ tasks, onClose }: { tasks: TodayTask[]; onClose: () => void }) {
  const { state, act } = useToday();
  const { change } = useTaskActions();
  const { take } = useTrash();
  const [at, setAt] = useState(0);
  const [way, setWay] = useState<Verdict>("today");
  // Как вернуть каждую: «Отменить» идёт назад по одной.
  const undos = useRef<(() => void)[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const task = tasks.at(at);
  const { dayDate } = state;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    return () => before?.focus({ preventScroll: true });
  }, []);

  function decide(verdict: Verdict) {
    if (!task) return;
    if (verdict === "trash") undos.current.push(take([task]).undo);
    else if (verdict === "done") {
      act("PATCH", `/api/tasks/${task.id}`, { done: true });
      undos.current.push(() => act("PATCH", `/api/tasks/${task.id}`, { done: false }));
    } else {
      const day = verdict === "today" ? dayDate : addDays(dayDate, 1);
      // Просроченные подзадачи едут вместе с главной.
      const moved = [
        task,
        ...state.tasks.filter(
          (item) =>
            item.parentId === task.id && !item.archived && overdueSince(item, dayDate) !== null,
        ),
      ].map(({ id, ...item }) => ({ id, was: overdueSince({ id, ...item }, dayDate) ?? item.day }));
      for (const { id } of moved) change(id, { day });
      undos.current.push(() => moved.forEach(({ id, was }) => change(id, { day: was })));
    }
    setWay(verdict);
    setAt(at + 1);
  }
  function undo() {
    undos.current.pop()?.();
    setAt(at - 1);
  }

  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-modal
      aria-label={t("Разобрать просроченное")}
      data-overlay="always"
      data-keep-peek
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          return onClose();
        }
        // На кнопке Enter нажимает её саму.
        if (event.key === "Enter" && event.target !== box.current) return;
        const verdict = KEYS[event.key];
        if (!verdict || !task || event.repeat) return;
        event.preventDefault();
        decide(verdict);
      }}
      className="screen-in fixed inset-0 z-60 flex touch-none flex-col items-center overflow-hidden bg-background px-4 pt-[calc(0.75rem+var(--top))] pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none"
    >
      <div className="flex w-full max-w-md items-center justify-between">
        <button type="button" onClick={onClose} className="btn btn-sm h-11 bg-transparent px-3">
          {t("Закрыть")}
        </button>
        <span aria-live="polite" className="font-bold tabular-nums">
          {task ? t("{0} из {1}", at + 1, tasks.length) : ""}
        </span>
        <button
          type="button"
          disabled={at === 0}
          onClick={undo}
          className="btn btn-sm h-11 bg-transparent px-3 text-primary disabled:opacity-0"
        >
          {t("Отменить")}
        </button>
      </div>
      <div className="relative grid w-full max-w-sm flex-1 place-items-center">
        <AnimatePresence custom={way} initial={false}>
          {task ? (
            <ReviewCard
              key={task.id}
              task={task}
              next={tasks.at(at + 1) !== undefined}
              onDecide={decide}
            />
          ) : (
            <motion.div
              key="end"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="col-start-1 row-start-1 flex flex-col items-center gap-5 text-center"
            >
              <span className="grid size-16 place-items-center rounded-full bg-done/15 text-done">
                <Icon path={ICONS.check} className="size-7 [stroke-width:2]" />
              </span>
              <p className="section-title">{t("Просроченных больше нет")}</p>
              <button type="button" onClick={onClose} className="btn btn-primary btn-lg">
                {t("К задачам")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      {task && (
        <div className="grid w-full max-w-md grid-cols-4 gap-2">
          {CHOICES.map(({ key, icon, label, tone }) => (
            <button
              key={key}
              type="button"
              onClick={() => decide(key)}
              className="flex flex-col items-center gap-1.5 text-xs font-semibold active:scale-95"
            >
              <span className={`grid size-14 place-items-center rounded-full ${tone}`}>
                <Icon path={icon} className="size-5.5" />
              </span>
              {label()}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

function ReviewCard({
  task,
  next,
  onDecide,
}: {
  task: TodayTask;
  /** За карточкой есть ещё: виден её край. */
  next: boolean;
  onDecide: (verdict: Verdict) => void;
}) {
  const { state } = useToday();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-7, 7]);
  const toToday = useTransform(x, [30, 110], [0, 1]);
  const toTomorrow = useTransform(x, [-110, -30], [1, 0]);
  const toTrash = useTransform(() =>
    Math.abs(x.get()) > Math.abs(y.get()) ? 0 : Math.min(1, Math.max(0, (y.get() - 30) / 80)),
  );
  const since = overdueSince(task, state.dayDate);
  const list = state.lists.find(({ id }) => id === task.listId);

  return (
    <motion.div
      style={{ x, y, rotate }}
      drag
      dragMomentum={false}
      onDragEnd={(_, { offset, velocity }) => {
        const verdict = verdictOf(offset, velocity);
        if (verdict) return onDecide(verdict);
        void animate(x, 0, { type: "spring", stiffness: 500, damping: 36 });
        void animate(y, 0, { type: "spring", stiffness: 500, damping: 36 });
      }}
      variants={{
        away: (way: Verdict) => ({ ...AWAY[way], opacity: 0, transition: { duration: 0.24 } }),
      }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
      exit="away"
      className="relative col-start-1 row-start-1 flex min-h-64 w-full cursor-grab flex-col justify-between gap-6 rounded-card bg-raised p-6 shadow-2xl shadow-shade/50 select-none active:cursor-grabbing"
    >
      {next && (
        <span
          aria-hidden
          className="absolute inset-x-5 -bottom-2.5 -z-10 h-10 rounded-card bg-raised/50"
        />
      )}
      <div className="flex items-start justify-between gap-3 text-sm font-semibold">
        <span className="flex items-center gap-1.5 text-late">
          <Icon path={ICONS.calendar} />
          {formatShortDay(since, state.dayDate, true)}
        </span>
        <DifficultyMark difficulty={task.difficulty} />
      </div>
      <p className="line-clamp-5 text-2xl leading-tight font-bold break-words">{task.title}</p>
      <p className="flex min-h-5 items-center gap-1.5 text-sm text-muted">
        {list && (
          <>
            <ListMark color={list.color} className="size-4" />
            <span className="truncate">{list.title}</span>
          </>
        )}
      </p>
      <Stamp show={toToday} className="left-5 bg-primary text-background">
        {t("Сегодня")}
      </Stamp>
      <Stamp show={toTomorrow} className="right-5 bg-foreground text-background">
        {t("Завтра")}
      </Stamp>
      <Stamp show={toTrash} className="left-1/2 -translate-x-1/2 bg-danger text-background">
        {t("В корзину")}
      </Stamp>
    </motion.div>
  );
}

/** Что будет, если отпустить: проступает, пока тянут. */
function Stamp({
  show,
  className,
  children,
}: {
  show: MotionValue<number>;
  className: string;
  children: string;
}) {
  return (
    <motion.span
      aria-hidden
      style={{ opacity: show }}
      className={`absolute -top-4 rounded-full px-4 py-1.5 text-sm font-bold whitespace-nowrap ${className}`}
    >
      {children}
    </motion.span>
  );
}
