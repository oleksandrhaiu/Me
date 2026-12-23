"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Check } from "@/components/today/check";
import { ListMark } from "@/components/today/list-mark";
import { QuickMarks } from "@/components/today/quick-hints";
import { whenText } from "@/components/today/task-menus";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { parseQuick } from "@/lib/rules/quick-add";

const EASE = [0.2, 0.8, 0.2, 1] as const;
const TYPE_MS = 65;

/** Кадры по кругу, как в гифке. При «Меньше движения» стоит один, самый понятный. */
function useFrames(durations: readonly number[], still: number): number {
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const wait = durations[frame];
  const count = durations.length;
  useEffect(() => {
    if (reduced) return;
    const timer = setTimeout(() => setFrame((frame + 1) % count), wait);
    return () => clearTimeout(timer);
  }, [frame, wait, count, reduced]);
  return reduced ? still : frame;
}

const STAGE =
  "relative flex h-44 flex-col justify-center gap-3 overflow-hidden rounded-card bg-background/60 px-4 select-none";
const ROW = "flex min-h-12 items-center gap-3 rounded-control bg-raised px-3 py-2";

/** Печатают задачу обычными словами, и она становится строкой со сроком и списком. */
export function TypeScene() {
  const { dayDate } = useToday().state;
  const text = t("Купить хлеб завтра в 18:30 #дом");
  const list = t("дом");
  const frames = [...Array.from(text, () => TYPE_MS), 700, 2600];
  const frame = useFrames(frames, frames.length - 1);
  const typed = text.slice(0, frame + 1);
  const context = { today: dayDate, now: "12:00", lists: [{ id: "home", title: list }] };
  const { marks } = parseQuick(typed, context);
  const task = parseQuick(text, context);
  const added = frame === frames.length - 1;
  return (
    <div aria-hidden className={STAGE}>
      <div className="flex items-start gap-2 rounded-control bg-raised px-3 py-1.5 ring-1 ring-primary/50">
        <Icon path={ICONS.plus} className="mt-2.5 size-4 shrink-0 text-primary" />
        <span className="relative isolate min-h-9 flex-1 py-1.5">
          <QuickMarks text={typed} marks={marks} />
          {typed}
          <span className="ml-px inline-block h-4.5 w-px translate-y-0.5 animate-pulse bg-primary" />
        </span>
      </div>
      <motion.div
        initial={false}
        animate={{ opacity: added ? 1 : 0, y: added ? 0 : -10 }}
        transition={{ duration: 0.35, ease: EASE }}
        className={ROW}
      >
        <Check done={false} round />
        <span className="min-w-0">
          <span className="block truncate">{task.title}</span>
          <span className="flex items-center gap-3 text-xs text-muted">
            <span className="flex items-center gap-1">
              <Icon path={ICONS.calendar} className="size-3.5" />
              {whenText({ day: task.day ?? null, time: task.time }, dayDate)}
            </span>
            <span className="flex items-center gap-1">
              <ListMark color="blue" className="size-3.5" />
              {list}
            </span>
          </span>
        </span>
      </motion.div>
    </div>
  );
}

/** Палец смахивает задачу: вправо — сделано, влево — на завтра. */
export function SwipeScene() {
  // 0 стоит, 1 тянут вправо, 2 сделано, 3 стоит, 4 тянут влево, 5 вернулась с новым сроком.
  const frame = useFrames([700, 900, 1500, 600, 900, 1500], 1);
  const x = frame === 1 ? 130 : frame === 4 ? -130 : 0;
  const right = frame < 3;
  const move = { duration: 0.6, ease: EASE };
  return (
    <div aria-hidden className={STAGE}>
      <div
        className={`relative overflow-hidden rounded-control ${right ? "bg-done" : "bg-primary"}`}
      >
        <span
          className={`absolute inset-y-0 flex items-center gap-2 px-4 text-sm font-bold text-background ${
            right ? "left-0" : "right-0 flex-row-reverse"
          }`}
        >
          <Icon path={right ? ICONS.check : ICONS.calendar} className="size-5" />
          {right ? t("Сделано") : t("Завтра")}
        </span>
        <motion.div initial={false} animate={{ x }} transition={move} className={ROW}>
          <Check done={frame === 2} round />
          <span className="min-w-0 flex-1">
            <span className="block truncate">{t("Полить цветы")}</span>
            <span className={`text-xs ${frame === 5 ? "text-muted" : "text-today"}`}>
              {frame === 5 ? t("Завтра") : t("Сегодня")}
            </span>
          </span>
        </motion.div>
      </div>
      <motion.span
        initial={false}
        animate={{ x, opacity: x ? 0.45 : 0, scale: x ? 1 : 1.4 }}
        transition={move}
        className="absolute top-1/2 left-1/2 -mt-1 -ml-5 size-10 rounded-full bg-foreground"
      />
    </div>
  );
}

function Key({ label, down }: { label: string; down: boolean }) {
  return (
    <kbd
      className={`rounded-lg border border-foreground/15 px-3 py-1.5 font-sans text-sm font-bold transition-[translate,background-color,color] duration-150 ${
        down ? "translate-y-0.5 bg-primary text-background" : "bg-raised text-muted"
      }`}
    >
      {label}
    </kbd>
  );
}

/** Shift и Enter открывают под названием заметку. */
export function KeysScene() {
  const frame = useFrames([900, 350, 500, 700, 700, 2000], 5);
  const lines = [t("Билеты"), t("Зарядка")];
  return (
    <div aria-hidden className={STAGE}>
      <div className="flex justify-center gap-2">
        <Key label="Shift" down={frame === 1 || frame === 2} />
        <Key label="Enter" down={frame === 2} />
      </div>
      <div className="h-24 rounded-control bg-raised px-3 py-2 ring-1 ring-primary/50">
        <p className="font-semibold">{t("Собрать рюкзак")}</p>
        {lines.map((line, index) => (
          <motion.p
            key={line}
            initial={false}
            animate={{ opacity: frame >= 3 + index ? 1 : 0, y: frame >= 3 + index ? 0 : -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="mt-1 flex items-center gap-2 text-sm text-muted"
          >
            <Check done={false} small />
            {line}
          </motion.p>
        ))}
      </div>
    </div>
  );
}

/** Задача сделана, очки доходят до цели, игры открываются. */
export function PointsScene() {
  const frame = useFrames([1100, 1000, 2400], 2);
  const done = frame > 0;
  const points = done ? DAY_GOAL_POINTS : DAY_GOAL_POINTS - 10;
  return (
    <div aria-hidden className={STAGE}>
      <div className={ROW}>
        <Check done={done} round />
        <span data-done={done} className="flex-1 truncate">
          {t("Подготовить отчёт")}
        </span>
        <motion.span
          initial={false}
          animate={{ opacity: done ? 1 : 0, y: done ? 0 : 8 }}
          transition={{ duration: 0.3, ease: EASE }}
          className="font-bold text-primary tabular-nums"
        >
          +10
        </motion.span>
      </div>
      <div className="flex items-center gap-3 px-1">
        <span className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/10">
          <motion.span
            initial={false}
            animate={{ scaleX: points / DAY_GOAL_POINTS }}
            transition={{ duration: 0.7, ease: EASE }}
            className="block h-full origin-left rounded-full bg-primary"
          />
        </span>
        <span className="w-12 text-right text-sm font-bold tabular-nums">
          {points}/{DAY_GOAL_POINTS}
        </span>
        <span
          className={`grid size-10 place-items-center rounded-full transition-colors duration-300 ${
            frame === 2 ? "bg-primary text-background" : "bg-foreground/8 text-muted"
          }`}
        >
          <Icon path={ICONS.gamepad} className="size-5" />
        </span>
      </div>
    </div>
  );
}
