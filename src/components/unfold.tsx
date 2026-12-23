"use client";

import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";

const EASE = [0.2, 0.8, 0.2, 1] as const;

/**
 * Блок раскрывается и складывается, соседи съезжают следом, а не прыгают. gap — отступ между блоками у
 * родителя: он складывается вместе с блоком. Другой key ставит содержимое сразу, без движения.
 */
export function Unfold({
  show,
  gap = 0,
  className,
  children,
}: {
  show: boolean;
  gap?: number;
  className?: string;
  children: ReactNode;
}) {
  const folded = { opacity: 0, height: 0, marginBottom: -gap, overflow: "hidden" };
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          className={className}
          initial={folded}
          animate={{
            opacity: 1,
            height: "auto",
            marginBottom: 0,
            transitionEnd: { overflow: "visible" },
          }}
          exit={folded}
          transition={{ duration: 0.24, ease: EASE }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
