"use client";

import { motion } from "motion/react";
import { GamePath } from "@/components/games/game-path";
import { ShareButton } from "@/components/people/share-button";
import { DAY_GOAL_POINTS, MAX_UNTIMED_POINTS } from "@/lib/rules/points";
import { formatDuration, formatPoints } from "./format";
import { useToday } from "./today-provider";

/** Счёт дня в очках. Цель одна: она же открывает игры. */
export function DayScore() {
  const { points, gate, sleep, mode, grace } = useToday().state;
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
        : left > 0 && grace.target !== "slots"
          ? gate.capMinutes > 0
            ? `Ещё ${formatPoints(left)}, и можно играть`
            : `До цели ещё ${formatPoints(left)}`
          : sleep.status === "pending"
            ? "Осталось отметить подъём"
            : gate.limitMinutes === 0 && gate.capMinutes > 0
              ? "Любое дело откроет игры"
              : "Цель дня есть";

  return (
    <section aria-label="Счёт дня" className="card flex flex-col gap-4 p-4 md:px-5">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-lg leading-tight font-bold">{next}</p>
        <ShareButton item={{ kind: "day" }} label="Поделиться итогом дня" />
      </div>
      {mode !== "sick" && gate.capMinutes > 0 && <GamePath />}
      <p className="flex flex-wrap gap-x-4 text-xs text-muted">
        <span>
          За сегодня{" "}
          <motion.span
            key={points.total}
            initial={{ scale: 1.35 }}
            animate={{ scale: 1 }}
            className="inline-block font-mono font-bold text-success"
          >
            {points.total}
          </motion.span>
        </span>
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
