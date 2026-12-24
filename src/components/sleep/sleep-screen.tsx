"use client";

import type { ReactNode } from "react";
import { useServerNow, useToday } from "@/components/today/today-provider";
import type { Night, SleepSchedule } from "@/lib/rules/schedule";
import { fallAsleep, sleepCoach, type SleepPlan } from "@/lib/rules/sleep-plan";
import { guidesFor } from "./guides";
import { Nights } from "./nights";
import { SleepGuides } from "./sleep-guides";
import { SleepHero } from "./sleep-hero";
import { SleepSettings } from "./sleep-plan";
import { SleepToday } from "./sleep-today";

/** Экран сна: что сейчас, план до утра и график, прошлые ночи, статьи. */
export function SleepScreen({
  nights,
  schedule,
  plan,
  tuned,
  today,
  auto,
}: {
  nights: Night[];
  schedule: SleepSchedule;
  plan: SleepPlan;
  tuned: boolean;
  today: string;
  /** Автоотметка с iPhone, в окне графика. */
  auto: ReactNode;
}) {
  const { state } = useToday();
  const now = useServerNow();
  const { bed } = state.sleepMarks;
  const coach = sleepCoach({
    nights,
    schedule,
    target: plan.target,
    answers: plan.answers,
    today,
    night: bed.day,
    bedMarked: bed.state === "done" && bed.at ? new Date(bed.at) : null,
    now: new Date(now),
    timeZone: state.timeZone,
  });

  return (
    <>
      <SleepHero coach={coach} manual={nights.some(({ day, manual }) => day === today && manual)} />
      <div className="grid gap-4 md:grid-cols-2">
        <SleepToday coach={coach} />
        <SleepSettings schedule={schedule} plan={plan} tuned={tuned} auto={auto} />
      </div>
      <Nights
        nights={nights}
        schedule={schedule}
        latency={fallAsleep(plan.answers)}
        today={today}
      />
      <div className="mt-2">
        <SleepGuides suited={guidesFor(coach.kind, plan.answers?.troubles ?? [])} />
      </div>
    </>
  );
}
