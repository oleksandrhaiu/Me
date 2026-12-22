"use client";

import { motion } from "motion/react";
import { useState } from "react";

/** Галочка: кружок заливается, она прорисовывается, наружу расходится волна. Сама по себе не кнопка. */
export function Check({
  done,
  round = false,
  small = false,
  accent = false,
  tone,
}: {
  done: boolean;
  round?: boolean;
  small?: boolean;
  accent?: boolean;
  /** Цвет пустого кружка: так видно приоритет дела, как в Todoist. */
  tone?: string;
}) {
  // Волна только при отметке сейчас, а не при каждом показе списка.
  const [was, setWas] = useState(done);
  const [waves, setWaves] = useState(0);
  if (was !== done) {
    setWas(done);
    if (done) setWaves((count) => count + 1);
  }
  const shape = round ? "rounded-full" : "rounded-md";
  const fresh = done && waves > 0;

  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ scale: done ? [1, 0.82, 1.14, 1] : 1 }}
      transition={{ duration: 0.45, times: [0, 0.25, 0.6, 1], ease: "easeOut" }}
      className={`relative grid shrink-0 place-items-center border-2 transition-colors duration-150 ${shape} ${
        small ? "size-4.5" : "size-5.5"
      } ${
        done
          ? "border-done text-background"
          : tone
            ? tone
            : accent
              ? "border-primary group-hover/check:bg-primary/20"
              : "border-foreground/30 group-hover/check:border-foreground/60"
      }`}
    >
      {/* Заливка растёт из середины, за ней прорисовывается галочка. */}
      <motion.span
        className={`absolute -inset-px bg-done ${shape}`}
        initial={false}
        animate={{ scale: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ duration: done ? 0.22 : 0.12, ease: [0.2, 0.8, 0.2, 1] }}
      />
      {fresh && (
        <motion.span
          key={waves}
          className={`pointer-events-none absolute -inset-0.5 border-2 border-done ${shape}`}
          initial={{ scale: 1, opacity: 0.6 }}
          animate={{ scale: 2.1, opacity: 0 }}
          transition={{ delay: 0.16, duration: 0.55, ease: [0.2, 0.7, 0.2, 1] }}
        />
      )}
      <svg
        viewBox="0 0 16 16"
        className={`relative ${small ? "size-3" : "size-3.5"}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
      >
        <motion.path
          d="M3 8.5 6.5 12 13 4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
          transition={
            done
              ? {
                  pathLength: { delay: 0.14, duration: 0.32, ease: [0.4, 0, 0.2, 1] },
                  opacity: { delay: 0.14, duration: 0.01 },
                }
              : { duration: 0.12 }
          }
        />
      </svg>
    </motion.span>
  );
}
