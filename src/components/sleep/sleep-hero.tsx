"use client";

import { formatTime } from "@/components/today/format";
import { useToday } from "@/components/today/today-provider";
import type { SleepKind } from "@/lib/rules/sleep";
import type { SleepMarkState } from "@/lib/today/types";
import { SleepIcon, useNextMark } from "./sleep-now";

/** Звёзды: место в процентах и размер в пикселях. */
const STARS = [
  [8, 22, 2],
  [17, 62, 1],
  [24, 14, 1],
  [33, 40, 2],
  [41, 10, 1],
  [52, 30, 1],
  [61, 12, 2],
  [68, 52, 1],
  [76, 24, 1],
  [84, 44, 2],
  [91, 16, 1],
  [95, 66, 1],
];
const ACTIONS: { kind: SleepKind; label: string }[] = [
  { kind: "bed", label: "Ложусь спать" },
  { kind: "wake", label: "Встаю" },
];

/** Верх экрана сна: что дальше и две отметки, которые всегда на виду. */
export function SleepHero() {
  const { state } = useToday();
  const { isBed, isOpen, target, title, left, missed, mark, pending, error } = useNextMark();

  const note = ({ state: mark, at, opensAt, closesAt }: SleepMarkState) => {
    const time = (iso: string) => formatTime(iso, state.timeZone);
    if (mark === "done") return `отмечено в ${time(at!)}`;
    if (mark === "open") return `вовремя до ${time(closesAt)}`;
    if (mark === "late") return "запишем, но ночь не засчитается";
    return `с ${time(opensAt)}`;
  };

  return (
    <section
      aria-label="Сон сейчас"
      className="relative flex flex-col items-center gap-8 py-8 text-center"
    >
      {/* Ночное небо уходит за края и растворяется в фоне. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-4 -top-24 bottom-0 bg-[radial-gradient(50%_85%_at_50%_0%,rgb(94_92_230/0.34),transparent)] md:-inset-x-8"
      >
        {STARS.map(([left, top, size]) => (
          <span
            key={left}
            style={{ left: `${left}%`, top: `${top}%`, width: size * 1.5, height: size * 1.5 }}
            className="absolute rounded-full bg-white/60"
          />
        ))}
      </div>
      <div className="relative">
        <p className="text-5xl leading-tight font-extrabold tracking-tight tabular-nums md:text-6xl">
          {target}
        </p>
        <p className="mt-1 text-lg font-bold">{title ?? (isBed ? "Отбой" : "Подъём")}</p>
        <p className="mt-1 text-muted">{isOpen ? "Отметь внизу" : `через ${left}`}</p>
        {missed && <p className="mt-2 text-sm text-glow">{missed}</p>}
      </div>
      <div className="relative grid w-full max-w-lg grid-cols-2 gap-3">
        {ACTIONS.map(({ kind, label }) => {
          const item = state.sleepMarks[kind];
          const active = item.state === "open" || item.state === "late";
          const main = isOpen && isBed === (kind === "bed") && item.state === "open";
          return (
            <button
              key={kind}
              type="button"
              disabled={!active || pending}
              onClick={() => mark(kind)}
              className={`flex flex-col items-center gap-1.5 rounded-card px-3 py-5 transition enabled:active:scale-97 ${
                main
                  ? "bg-primary text-background shadow-lg shadow-primary/25 hover:brightness-110"
                  : active
                    ? "bg-white/10 hover:bg-white/14"
                    : "bg-white/5"
              }`}
            >
              <SleepIcon
                isBed={kind === "bed"}
                className={`size-7 ${main ? "" : kind === "bed" ? "text-primary" : "text-amber"} ${active ? "" : "opacity-60"}`}
              />
              <span
                className={`text-lg leading-tight font-bold ${active ? "" : "text-foreground/70"}`}
              >
                {label}
              </span>
              <span
                className={`text-sm leading-snug ${main ? "text-background/75" : "text-muted"}`}
              >
                {note(item)}
              </span>
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="relative text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
