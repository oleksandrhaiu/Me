"use client";

import { motion } from "motion/react";
import { ProgressBar } from "@/components/progress-bar";
import { DAY_GOAL_POINTS, MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { formatDuration, formatPoints } from "./format";
import { useToday } from "./today-provider";

/** Счёт дня в очках. Цель одна: она же открывает игры. */
export function DayScore() {
  const { points, gate, sleep, mode } = useToday().state;
  const left = DAY_GOAL_POINTS - points.total;
  const parts = [
    { name: "дела", value: points.tasks },
    { name: "фокус", value: points.focus },
    { name: "привычки", value: points.habits },
  ];
  const next =
    mode === "sick"
      ? "Сегодня отдых"
      : gate.remainingMinutes > 0
        ? `Можно играть ${formatDuration(gate.remainingMinutes)}`
        : left > 0
          ? `До ${gate.capMinutes > 0 ? "игр" : "цели"} ещё ${formatPoints(left)}`
          : sleep.status === "pending"
            ? "Осталось отметить подъём"
            : "Цель дня есть";

  return (
    <section aria-label="Счёт дня" className="card flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-bold">{next}</p>
        <p className="font-mono tabular-nums">
          <motion.span
            key={points.total}
            initial={{ scale: 1.35 }}
            animate={{ scale: 1 }}
            className="inline-block text-3xl font-bold text-success"
          >
            {points.total}
          </motion.span>
          <span className="text-sm text-muted"> / {DAY_GOAL_POINTS}</span>
        </p>
      </div>
      <ProgressBar label="Очки за день" value={points.total / DAY_GOAL_POINTS} />
      <p className="flex flex-wrap gap-x-4 text-xs text-muted">
        {parts.map(({ name, value }) => (
          <span key={name}>
            {name} <span className="font-mono font-bold text-foreground">+{value}</span>
          </span>
        ))}
        {points.untimedCapped && (
          <span className="text-glow">
            Дальше очки даёт фокус: за галочки уже +{MAX_UNTIMED_POINTS}
          </span>
        )}
      </p>
    </section>
  );
}
