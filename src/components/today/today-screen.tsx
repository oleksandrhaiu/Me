"use client";

import type { TodayState } from "@/lib/today/types";
import { FocusSection } from "./focus-section";
import { formatDay } from "./format";
import { GateBanner } from "./gate-banner";
import { SleepCard } from "./sleep-card";
import { useToday } from "./use-today";

export function TodayScreen({ initialState }: { initialState: TodayState }) {
  const { state, error, pending, send } = useToday(initialState);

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
      <GateBanner state={state} />
      <SleepCard state={state} pending={pending} send={send} />
      <FocusSection state={state} pending={pending} send={send} />
    </div>
  );
}
