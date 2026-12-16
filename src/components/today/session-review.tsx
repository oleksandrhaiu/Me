"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { withoutReview } from "@/lib/rules/optimistic";
import { useToday } from "./today-provider";

const MOODS = ["😣", "😕", "😐", "🙂", "😄"];
const MOOD_NAMES = ["Плохо", "Так себе", "Нормально", "Хорошо", "Отлично"];

/** Два вопроса после игры. Ответ нужен для итогов недели, не для наказания. */
export function SessionReview() {
  const { state, act, showToast } = useToday();
  const { review } = state;
  const [mood, setMood] = useState<number | null>(null);

  function save(stoppedInTime: boolean) {
    act("POST", "/api/session/review", { id: review!.id, mood, stoppedInTime }, withoutReview);
    setMood(null);
    if (!stoppedInTime) {
      showToast({
        id: "overtime",
        title: "Бывает, прогресс не сгорел",
        body: "В следующий раз возьми время с запасом на один матч",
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
          <h2 className="font-bold">
            Как после игры{review.game ? ` в ${review.game}` : ""}?
          </h2>
          <div className="flex justify-between">
            {MOODS.map((face, index) => (
              <button
                key={face}
                type="button"
                aria-label={MOOD_NAMES[index]}
                aria-pressed={mood === index + 1}
                onClick={() => setMood(index + 1)}
                className={`grid size-11 place-items-center rounded-full text-2xl transition active:scale-90 ${
                  mood === index + 1 ? "bg-primary/25" : "opacity-70 hover:opacity-100"
                }`}
              >
                {face}
              </button>
            ))}
          </div>
          {mood !== null && (
            <div className="flex flex-col gap-2 text-sm">
              <p className="text-muted">Получилось остановиться вовремя?</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => save(false)} className="btn flex-1">
                  Не совсем
                </button>
                <button type="button" onClick={() => save(true)} className="btn btn-success flex-1">
                  Да
                </button>
              </div>
            </div>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
