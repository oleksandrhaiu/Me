"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

const SPARKS = 8;
const R = 10;
const LENGTH = 2 * Math.PI * R;

/**
 * Отметка привычки — не галочка дела, а кольцо: оно замыкается, внутри загорается точка,
 * а наружу разлетаются искры. Привычка остаётся на месте, завтра её отметят снова.
 */
export function HabitCheck({
  done,
  progress,
}: {
  done: boolean;
  /** Цель числом: кольцо заполняется по мере набора, внутри — сколько уже есть. */
  progress?: { amount: number; goal: number };
}) {
  const share = done ? 1 : progress ? Math.min(1, progress.amount / progress.goal) : 0;
  const count = !done && progress && progress.amount > 0 ? String(progress.amount) : null;
  const still = useReducedMotion();
  // Искры только при отметке сейчас, а не при каждом показе списка.
  const [was, setWas] = useState(done);
  const [bursts, setBursts] = useState(0);
  if (was !== done) {
    setWas(done);
    if (done) setBursts((count) => count + 1);
  }

  return (
    <span aria-hidden className="relative grid size-7 place-items-center">
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-7 -rotate-90">
        <circle
          cx="12"
          cy="12"
          r={R}
          fill="none"
          strokeWidth="2.2"
          className="stroke-foreground/25 transition-colors group-hover/check:stroke-foreground/50"
        />
        <motion.circle
          cx="12"
          cy="12"
          r={R}
          fill="none"
          strokeWidth="2.6"
          strokeLinecap="round"
          className="stroke-done"
          strokeDasharray={LENGTH}
          initial={false}
          animate={{ strokeDashoffset: LENGTH * (1 - share), opacity: share ? 1 : 0 }}
          transition={{ duration: still ? 0 : 0.45, ease: [0.3, 0.7, 0.2, 1] }}
        />
      </svg>
      <motion.span
        className="size-2.5 rounded-full bg-done"
        initial={false}
        animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{
          delay: done && !still ? 0.3 : 0,
          type: "spring",
          stiffness: 500,
          damping: 18,
        }}
      />
      {count && (
        <span
          className={`absolute font-bold tabular-nums ${count.length > 3 ? "text-[0.45rem]" : count.length > 2 ? "text-[0.55rem]" : "text-xs"}`}
        >
          {count}
        </span>
      )}
      <AnimatePresence>
        {done && bursts > 0 && !still && (
          <motion.span key={bursts} className="pointer-events-none absolute inset-0">
            {Array.from({ length: SPARKS }, (_, index) => {
              const angle = (index / SPARKS) * Math.PI * 2;
              return (
                <motion.span
                  key={index}
                  className="absolute top-1/2 left-1/2 -mt-0.5 -ml-0.5 size-1 rounded-full bg-done"
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                  animate={{
                    x: Math.cos(angle) * 20,
                    y: Math.sin(angle) * 20,
                    opacity: 0,
                    scale: 0.4,
                  }}
                  transition={{ delay: 0.35, duration: 0.5, ease: "easeOut" }}
                />
              );
            })}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** Серия: число подпрыгивает, когда растёт. */
export function StreakBadge({ streak, label }: { streak: number; label: string }) {
  return (
    <span
      title={label}
      className={`flex items-center gap-1 text-xs font-semibold tabular-nums ${
        streak > 0 ? "text-streak" : "text-muted"
      }`}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="size-3.5" fill="currentColor">
        <path d="M8.6 1.2c.3 2.2-1 3.4-2 4.6C5.6 7 4.5 8.2 4.5 10a3.5 3.5 0 0 0 7 0c0-1.3-.6-2.2-1.2-2.9.1 1-.3 1.7-1 2 .5-2.6-.2-5.8-.7-7.9Z" />
      </svg>
      <motion.span
        key={streak}
        initial={{ y: -6, opacity: 0, scale: 1.4 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 20 }}
      >
        {streak}
      </motion.span>
    </span>
  );
}
