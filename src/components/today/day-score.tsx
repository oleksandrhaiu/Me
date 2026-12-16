"use client";

import { motion } from "motion/react";
import { GOOD_DAY_TASKS } from "@/lib/rules/gate";
import { MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { tasksOf } from "./lists";
import { useToday } from "./today-provider";

/** Счёт дня: главное на экране — сделанное, а не игры. */
export function DayScore() {
  const { points, tasks, dayDate, habits } = useToday().state;
  const today = tasksOf("today", tasks, dayDate);
  const done = today.filter((task) => task.done).length;
  const goal = Math.max(GOOD_DAY_TASKS, today.length);
  const parts = [
    { name: "дела", value: points.tasks },
    { name: "фокус", value: points.focus },
    { name: "привычки", value: points.habits },
  ];

  return (
    <section aria-label="Счёт дня" className="card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-4">
        <p className="font-bold">
          Сделано {done} из {today.length}
          <span className="block text-sm font-normal text-muted">
            {done >= GOOD_DAY_TASKS
              ? "Хороший день, стрик продлён"
              : `До хорошего дня ещё ${GOOD_DAY_TASKS - done}`}
            {habits.length > 0 &&
              ` · привычки ${habits.filter((habit) => habit.done).length}/${habits.length}`}
          </span>
        </p>
        <p className="text-right">
          <motion.span
            key={points.total}
            initial={{ scale: 1.35 }}
            animate={{ scale: 1 }}
            className="inline-block font-mono text-3xl font-bold text-success tabular-nums"
          >
            {points.total}
          </motion.span>
          <span className="block text-xs text-muted">очков</span>
        </p>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
        <motion.div
          initial={false}
          animate={{ width: `${(done / goal) * 100}%` }}
          className="h-full rounded-full bg-success"
        />
      </div>
      <p className="flex flex-wrap gap-x-4 text-xs text-muted">
        {parts.map(({ name, value }) => (
          <span key={name}>
            {name} <span className="font-mono font-bold text-foreground">+{value}</span>
          </span>
        ))}
        {points.untimedCapped && (
          <span className="text-glow">
            Без таймера сегодня уже максимум: +{MAX_UNTIMED_POINTS}. Дальше очки даёт фокус
          </span>
        )}
      </p>
    </section>
  );
}
