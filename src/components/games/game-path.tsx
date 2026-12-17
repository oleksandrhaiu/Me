"use client";

import Link from "next/link";
import { Icon, ICONS } from "@/components/icon";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";

const TILE = "grid size-11 shrink-0 place-items-center rounded-full transition-colors";

/** Дорожка к играм: подъём, 30 очков, игры. Одинаковая в делах и в играх. */
export function GamePath() {
  const { gate, sleep, points, grace } = useToday().state;
  const slept = sleep.status !== "pending";
  const earned = grace.target === "slots" || points.total >= DAY_GOAL_POINTS;
  const open = !isLocked(gate.status) && gate.status !== "REST";
  const part = earned ? 1 : points.total / DAY_GOAL_POINTS;

  const line = (fill: number) => (
    <span aria-hidden className="mt-5 h-1 min-w-4 flex-1 overflow-hidden rounded-full bg-white/10">
      <span
        style={{ transform: `translateX(${(fill - 1) * 100}%)` }}
        className="block h-full rounded-full bg-success transition-transform duration-500 ease-out"
      />
    </span>
  );
  const step = (done: boolean, icon: React.ReactNode, title: string, text: string) => (
    <span className="flex w-19 shrink-0 flex-col items-center gap-1.5 text-center">
      <span className={`${TILE} ${done ? "bg-success text-background" : "bg-white/8 text-muted"}`}>
        {done ? <Icon path={ICONS.check} className="size-5 [stroke-width:2.4]" /> : icon}
      </span>
      <span className="text-sm leading-tight font-bold">{title}</span>
      <span className="text-xs leading-tight text-muted tabular-nums">{text}</span>
    </span>
  );
  const emoji = (text: string) => (
    <span aria-hidden className="text-xl">
      {text}
    </span>
  );

  return (
    <div className="flex items-start">
      {slept ? (
        step(true, null, "Подъём", sleep.status === "ok" ? "отмечен" : "не отмечен")
      ) : (
        <Link href="/sleep" className="rounded-control transition-opacity hover:opacity-80">
          {step(false, emoji("☀️"), "Подъём", "отметить")}
        </Link>
      )}
      {line(part)}
      {step(
        earned,
        <span className="font-mono text-sm font-bold text-foreground">{points.total}</span>,
        `${DAY_GOAL_POINTS} очков`,
        earned ? (points.total >= DAY_GOAL_POINTS ? "есть" : "поблажка") : `ещё ${DAY_GOAL_POINTS - points.total}`,
      )}
      {line(open ? 1 : 0)}
      <Link href="/games" className="rounded-control transition-opacity hover:opacity-80">
        {step(
          false,
          <span className={open ? "" : "opacity-50 grayscale"}>{emoji("🎮")}</span>,
          "Игры",
          open ? formatDuration(gate.remainingMinutes) : "закрыты",
        )}
      </Link>
    </div>
  );
}
