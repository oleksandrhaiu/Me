"use client";

import { FocusSection } from "./focus-section";
import { formatDay } from "./format";
import { GateBanner } from "./gate-banner";
import { HabitsRow } from "./habits-row";
import { ModeSection } from "./mode-section";
import { SleepCard } from "./sleep-card";
import { useToday } from "./today-provider";

export function TodayScreen() {
  const { state, error } = useToday();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Сегодня</h1>
        <p className="text-muted">{formatDay(state.dayDate)}</p>
      </div>
      {error && (
        <p role="alert" className="card px-4 py-3 text-danger">
          {error}
        </p>
      )}
      <GateBanner />
      <SleepCard />
      <FocusSection />
      <HabitsRow />
      <ModeSection />
    </div>
  );
}
