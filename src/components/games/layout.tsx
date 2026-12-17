"use client";

import type { ReactNode } from "react";
import { PlotTitle } from "@/components/chart";
import { HERO_GRID } from "@/components/dial";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";

/** Слева круг, справа то, что к нему нужно, и счёт времени. */
export function GamesLayout({ hero, children }: { hero: ReactNode; children?: ReactNode }) {
  return (
    <div className={HERO_GRID}>
      {hero}
      <div className="flex min-w-0 flex-col gap-10">
        {children}
        <Balance />
      </div>
    </div>
  );
}

/** Сколько есть, сколько сыграно и откуда взялось. */
function Balance() {
  const { gate, points, mode, weekendBankMinutes } = useToday().state;
  const bank = mode === "weekend" && weekendBankMinutes > 0;
  const rows: [string, string][] = [
    ["Дела", `+${points.tasks}`],
    ["Фокус", `+${points.focus}`],
    ["Привычки", `+${points.habits}`],
    ...(bank ? [["Банк выходных", `+${weekendBankMinutes}`] as [string, string]] : []),
    ["Сыграно", formatDuration(Math.max(0, gate.limitMinutes - gate.remainingMinutes))],
    ["Максимум на сегодня", formatDuration(gate.capMinutes)],
  ];

  return (
    <section aria-label="Время игр" className="flex flex-col gap-3">
      <PlotTitle title="Доступно">
        <span className="text-xl font-extrabold text-success tabular-nums">
          {formatDuration(gate.remainingMinutes)}
        </span>
      </PlotTitle>
      <dl className="flex flex-col gap-2 text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="flex justify-between gap-4">
            <dt className="text-muted">{name}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
