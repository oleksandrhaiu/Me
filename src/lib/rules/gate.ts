import type { SleepStatus } from "./sleep";

export const MIN_SLOTS = 3;
export const MAX_SLOTS = 4;
/** После стольких переносов задача требует решения. */
export const CARRY_LIMIT = 3;

export type DayMode = "normal" | "weekend";
export type GateStatus =
  | "LOCKED_SLEEP"
  | "LOCKED_TASKS"
  | "UNLOCKED"
  | "PENALTY"
  | "IN_SESSION"
  | "EXHAUSTED";

export interface GateSettings {
  weekday_limit_minutes: number;
  weekend_limit_minutes: number;
  penalty_enabled: boolean;
  penalty_limit_minutes: number;
}

export interface Gate {
  status: GateStatus;
  limitMinutes: number;
  remainingMinutes: number;
}

export function slotsClosed(mode: DayMode, total: number, done: number): boolean {
  // В выходной слоты необязательны.
  return mode === "weekend" || (total >= MIN_SLOTS && done === total);
}

interface GateInput {
  mode: DayMode;
  sleep: SleepStatus;
  slotsTotal: number;
  slotsDone: number;
  usedMinutes: number;
  inSession: boolean;
  settings: GateSettings;
}

/** Что разрешено по сну и задачам, без учёта уже сыгранного. */
function baseGate({ mode, sleep, slotsTotal, slotsDone, settings }: GateInput): Omit<
  Gate,
  "remainingMinutes"
> {
  if (sleep === "pending" || (sleep === "failed" && !settings.penalty_enabled)) {
    return { status: "LOCKED_SLEEP", limitMinutes: 0 };
  }
  if (!slotsClosed(mode, slotsTotal, slotsDone)) {
    return { status: "LOCKED_TASKS", limitMinutes: 0 };
  }
  if (sleep === "failed") {
    return { status: "PENALTY", limitMinutes: settings.penalty_limit_minutes };
  }
  return {
    status: "UNLOCKED",
    limitMinutes:
      mode === "weekend" ? settings.weekend_limit_minutes : settings.weekday_limit_minutes,
  };
}

export function evaluateGate(input: GateInput): Gate {
  const { status, limitMinutes } = baseGate(input);
  const remainingMinutes = Math.max(0, limitMinutes - input.usedMinutes);
  const open = status === "UNLOCKED" || status === "PENALTY";
  return {
    // Начатая сессия идёт до конца, даже если шлюз тем временем закрылся.
    status: input.inSession ? "IN_SESSION" : open && remainingMinutes === 0 ? "EXHAUSTED" : status,
    limitMinutes,
    remainingMinutes,
  };
}
