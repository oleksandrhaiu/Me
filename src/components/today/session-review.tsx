"use client";

import { AnimatePresence, motion } from "motion/react";
import { withoutReview } from "@/lib/rules/optimistic";
import { useToday } from "./today-provider";

/** Один вопрос после игры. Ответ нужен для итогов недели, не для наказания. */
export function SessionReview() {
  const { state, act, showToast } = useToday();
  const { review } = state;

  function save(stoppedInTime: boolean) {
    act("POST", "/api/session/review", { id: review!.id, stoppedInTime }, withoutReview);
    if (!stoppedInTime) {
      showToast({
        id: "overtime",
        title: "Бывает",
        body: "В следующий раз бери время с запасом на матч",
      });
    }
  }

  return (
    <AnimatePresence initial={false}>
      {review && (
        <motion.section
          key={review.id}
          aria-label="Как прошла игра"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="card flex flex-col gap-3 p-4"
        >
          <h2 className="font-bold">Получилось остановиться вовремя?</h2>
          <div className="flex gap-2">
            <button type="button" onClick={() => save(false)} className="btn flex-1">
              Не совсем
            </button>
            <button type="button" onClick={() => save(true)} className="btn btn-success flex-1">
              Да
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
