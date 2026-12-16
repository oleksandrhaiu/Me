"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";

const INHALE = 4;
const CYCLE = 10;

/** Минута медленного дыхания: вдох 4 секунды, выдох 6. */
export function Relax({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [passed, setPassed] = useState(0);
  const done = passed >= seconds;

  useEffect(() => {
    if (done) return onDone();
    const timer = setTimeout(() => setPassed(passed + 1), 1000);
    return () => clearTimeout(timer);
  }, [passed, done, onDone]);

  const inhale = passed % CYCLE < INHALE;
  return (
    <div className="flex flex-col items-center gap-5 py-4">
      <div className="grid size-44 place-items-center">
        <motion.div
          animate={{ scale: done || !inhale ? 0.6 : 1 }}
          transition={{ duration: inhale ? INHALE : CYCLE - INHALE, ease: "easeInOut" }}
          className="col-start-1 row-start-1 size-44 rounded-full bg-primary/25"
        />
        <p className="col-start-1 row-start-1 font-bold">
          {done ? "Готово" : inhale ? "Вдох" : "Выдох"}
        </p>
      </div>
      <p className="text-center text-sm text-muted">
        Расслабь плечи, челюсть и руки.{" "}
        <span className="font-mono tabular-nums">{Math.max(0, seconds - passed)}</span>
      </p>
    </div>
  );
}
