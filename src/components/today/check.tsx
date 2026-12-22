"use client";

import { motion } from "motion/react";

/** Галочка: прорисовывается и чуть подпрыгивает. Сама по себе не кнопка. */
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
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={{ scale: done ? [1, 1.25, 1] : 1 }}
      transition={{ duration: 0.25 }}
      className={`grid shrink-0 place-items-center border-2 transition-colors duration-150 ${
        round ? "rounded-full" : "rounded-md"
      } ${small ? "size-4.5" : "size-5.5"} ${
        done
          ? "border-success bg-success text-background"
          : tone
            ? tone
            : accent
              ? "border-primary group-hover/check:bg-primary/20"
              : "border-foreground/30 group-hover/check:border-foreground/60"
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        className={small ? "size-3" : "size-3.5"}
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
          transition={{ duration: 0.18 }}
        />
      </svg>
    </motion.span>
  );
}
