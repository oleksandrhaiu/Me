import type { SleepStatus } from "./sleep";

export const MIN_SLOTS = 3;
export const MAX_SLOTS = 4;
/** После стольких переносов задача требует решения. */
export const CARRY_LIMIT = 3;

export type DayMode = "normal" | "weekend" | "sick";
/** На что потрачен щадящий день. */
export type GraceTarget = "sleep" | "slots" | "habit";
export type GateStatus =
  | "LOCKED_SLEEP"
  | "LOCKED_TASKS"
  | "UNLOCKED"
  | "PENALTY"
  | "IN_SESSION"
  | "EXHAUSTED"
  | "OVERRIDDEN"
  | "REST";

export interface GateSettings {
  weekday_limit_minutes: number;
  weekend_limit_minutes: number;
  penalty_enabled: boolean;
  penalty_limit_minutes: number;
  sick_day_grants_bank: boolean;
}

export interface Gate {
  status: GateStatus;
  limitMinutes: number;
  remainingMinutes: number;
}

export function slotsClosed(
  mode: DayMode,
  total: number,
  done: number,
  grace: GraceTarget | null,
): boolean {
  // В выходной слоты необязательны.
  if (mode === "weekend") return true;
  const forgiven = grace === "slots" ? 1 : 0;
  return total >= MIN_SLOTS && done >= total - forgiven;
}

export interface GateInput {
  mode: DayMode;
  grace: GraceTarget | null;
  sleep: SleepStatus;
  slotsTotal: number;
  slotsDone: number;
  usedMinutes: number;
  inSession: boolean;
  /** Банк выходного дня, прибавляется к лимиту только в выходные. */
  weekendBankMinutes: number;
  /** Лимит экстренной разблокировки, если она сегодня была. */
  emergencyMinutes: number | null;
  settings: GateSettings;
}

/** Что разрешено по режиму, сну и задачам, без учёта уже сыгранного. */
function baseGate(input: GateInput): Omit<Gate, "remainingMinutes"> {
  const { mode, grace, slotsTotal, slotsDone, settings } = input;
  if (mode === "sick") {
    return {
      status: "REST",
      limitMinutes: settings.sick_day_grants_bank ? settings.weekday_limit_minutes : 0,
    };
  }

  const sleep = input.sleep === "failed" && grace === "sleep" ? "ok" : input.sleep;
  if (sleep === "pending" || (sleep === "failed" && !settings.penalty_enabled)) {
    return { status: "LOCKED_SLEEP", limitMinutes: 0 };
  }
  if (!slotsClosed(mode, slotsTotal, slotsDone, grace)) {
    return { status: "LOCKED_TASKS", limitMinutes: 0 };
  }
  if (sleep === "failed") {
    return { status: "PENALTY", limitMinutes: settings.penalty_limit_minutes };
  }
  return {
    status: "UNLOCKED",
    limitMinutes:
      mode === "weekend"
        ? settings.weekend_limit_minutes + input.weekendBankMinutes
        : settings.weekday_limit_minutes,
  };
}

export function isLocked(status: GateStatus): boolean {
  return status === "LOCKED_SLEEP" || status === "LOCKED_TASKS";
}

export function evaluateGate(input: GateInput): Gate {
  let { status, limitMinutes } = baseGate(input);
  if (isLocked(status) && input.emergencyMinutes !== null) {
    status = "OVERRIDDEN";
    limitMinutes = input.emergencyMinutes;
  }
  const remainingMinutes = Math.max(0, limitMinutes - input.usedMinutes);

  if (input.inSession) {
    // Начатая сессия идёт до конца, даже если шлюз тем временем закрылся.
    status = "IN_SESSION";
  } else if (!isLocked(status) && remainingMinutes === 0) {
    // Больничный без игрового банка — это отдых, а не исчерпанный лимит.
    if (status !== "REST" || limitMinutes > 0) status = "EXHAUSTED";
  }
  return { status, limitMinutes, remainingMinutes };
}
