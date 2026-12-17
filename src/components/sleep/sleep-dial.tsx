"use client";

import type { ReactNode } from "react";
import { Dial, DialValue, Hero } from "@/components/dial";
import { minutesBetween, type SleepSchedule } from "@/lib/rules/schedule";
import { SleepIcon, useNextMark } from "./sleep-now";

const DAY = 24 * 60;
const MARKS = [
  { at: 0, label: "00" },
  { at: 0.25, label: "06" },
  { at: 0.5, label: "12" },
  { at: 0.75, label: "18" },
];
const part = (from: string, to: string) => minutesBetween(from, to) / DAY;

/** Сутки по кругу: дуга — ночь по графику, точка — сейчас. */
export function SleepDial({
  schedule,
  isWeekend,
  children,
}: {
  schedule: SleepSchedule;
  isWeekend: boolean;
  children: ReactNode;
}) {
  const { isBed, isOpen, target, now, title, hint, missed, action, mark, pending, error } =
    useNextMark();
  const [tonight, other] = isWeekend
    ? [schedule.weekend, schedule.weekday]
    : [schedule.weekday, schedule.weekend];
  // Утром ближайшая отметка ещё про прошедшую ночь, а у неё мог быть другой график.
  const night =
    [tonight, other].find((plan) => (isBed ? plan.bed : plan.wake) === target) ?? tonight;

  return (
    <Hero label="Сон сейчас">
      <Dial
        from={part("00:00", night.bed)}
        length={part(night.bed, night.wake)}
        marks={MARKS}
        now={part("00:00", now)}
        lively={isOpen}
      >
        <SleepIcon isBed={isBed} className={`size-6 ${isBed ? "text-primary" : "text-amber"}`} />
        <DialValue>{target}</DialValue>
        <p className="text-sm text-muted">{isBed ? "отбой" : "подъём"}</p>
      </Dial>
      <div className="relative flex flex-col items-center gap-1 text-center">
        {title && <p className="text-lg font-bold">{title}</p>}
        <p className="text-muted">{hint}</p>
        {missed && <p className="text-sm text-glow">{missed}</p>}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      {isOpen && (
        <button
          type="button"
          disabled={pending}
          onClick={mark}
          className="btn btn-primary relative rounded-full px-12 py-3.5 text-lg shadow-lg shadow-primary/25"
        >
          {action}
        </button>
      )}
      {children}
    </Hero>
  );
}
