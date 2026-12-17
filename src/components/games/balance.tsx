"use client";

import { PlotTitle } from "@/components/chart";
import { formatDuration } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";

/** Сколько есть, сколько сыграно и откуда взялось. */
export function Balance() {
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
    <section aria-label="Время игр" className="flex flex-col gap-1">
      <PlotTitle title="Доступно">
        <span className="text-xl font-extrabold text-success tabular-nums">
          {formatDuration(gate.remainingMinutes)}
        </span>
      </PlotTitle>
      <dl className="flex flex-col text-sm">
        {rows.map(([name, value]) => (
          <div key={name} className="row-line flex justify-between gap-4 py-2">
            <dt className="text-muted">{name}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
