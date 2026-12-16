"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** Общий характер движения: быстро и почти без отскока. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", stiffness: 520, damping: 42, mass: 0.8 }}
    >
      {children}
    </MotionConfig>
  );
}
