import { DAY_GOAL_POINTS, type Points } from "./points";
import type { SleepStatus } from "./sleep";

/** После стольких переносов задача требует решения. */
export const CARRY_LIMIT = 3;

export type DayMode = "normal" | "weekend" | "sick";
/** На что потрачен щадящий день. */
export type GraceTarget = "sleep" | "slots" | "habit";
export type GateStatus =
  | "LOCKED_SLEEP"
  /** Игровое время ещё не заработано. Имя хранится в базе с первой версии шлюза. */
  | "LOCKED_TASKS"
  | "UNLOCKED"
  | "PENALTY"
  | "IN_SESSION"
  | "EXHAUSTED"
  | "OVERRIDDEN"
  | "REST";

export interface GateSettings {
  /** Сколько минут игры даёт одно очко. */
  minutes_per_point: number;
  weekday_limit_minutes: number;
  weekend_limit_minutes: number;
  penalty_enabled: boolean;
  penalty_limit_minutes: number;
  sick_day_grants_bank: boolean;
  /** points — очки открывают игры, score — очки без игр, tracker — игры открыты и только считаются, tasks — игр нет. */
  points_mode?: string;
}

/** Без очков игры открыты: столько можно поставить за раз и за день, это просто учёт. */
export const FREE_PLAY_MINUTES = 8 * 60;

export interface Gate {
  status: GateStatus;
  /** Сколько игрового времени уже открыто. */
  limitMinutes: number;
  remainingMinutes: number;
  /** Больше этого сегодня не заработать. */
  capMinutes: number;
}

export interface GateInput {
  mode: DayMode;
  grace: GraceTarget | null;
  sleep: SleepStatus;
  points: Pick<Points, "total">;
  usedMinutes: number;
  inSession: boolean;
  /** Банк выходного дня, прибавляется к заработанному только в выходные. */
  weekendBankMinutes: number;
  /** Лимит экстренной разблокировки, если она сегодня была. */
  emergencyMinutes: number | null;
  settings: GateSettings;
}

type Allowed = Omit<Gate, "remainingMinutes">;

/** Сколько минут игры дали сегодняшние очки. */
export function earnedMinutes(
  points: GateInput["points"],
  grace: GraceTarget | null,
  rate: number,
  cap: number,
): number {
  const enough = grace === "slots" || points.total >= DAY_GOAL_POINTS;
  return enough ? Math.min(points.total * rate, cap) : 0;
}

/** Что разрешено по режиму, сну и очкам, без учёта уже сыгранного. */
function baseGate(input: GateInput): Allowed {
  const { mode, grace, points, settings } = input;
  if (settings.points_mode === "tracker") {
    return { status: "UNLOCKED", limitMinutes: FREE_PLAY_MINUTES, capMinutes: FREE_PLAY_MINUTES };
  }
  if (settings.points_mode === "tasks" || settings.points_mode === "score")
    return { status: "REST", limitMinutes: 0, capMinutes: 0 };
  if (mode === "sick") {
    // Иначе «Я болею» давал бы больше, чем целый день работы.
    const minutes = settings.sick_day_grants_bank ? settings.penalty_limit_minutes : 0;
    return { status: "REST", limitMinutes: minutes, capMinutes: minutes };
  }

  const sleep = input.sleep === "failed" && grace === "sleep" ? "ok" : input.sleep;
  const bank = mode === "weekend" && sleep === "ok" ? input.weekendBankMinutes : 0;
  const cap =
    sleep === "failed"
      ? settings.penalty_limit_minutes
      : mode === "weekend"
        ? settings.weekend_limit_minutes
        : settings.weekday_limit_minutes;
  const closed = (status: GateStatus, capMinutes: number): Allowed => ({
    status,
    limitMinutes: 0,
    capMinutes,
  });

  if (sleep === "failed" && !settings.penalty_enabled) return closed("LOCKED_SLEEP", 0);
  if (sleep === "pending") return closed("LOCKED_SLEEP", cap);

  const limitMinutes = earnedMinutes(points, grace, settings.minutes_per_point, cap) + bank;
  if (limitMinutes === 0) return closed("LOCKED_TASKS", cap + bank);
  return {
    status: sleep === "failed" ? "PENALTY" : "UNLOCKED",
    limitMinutes,
    capMinutes: cap + bank,
  };
}

export function isLocked(status: GateStatus): boolean {
  return status === "LOCKED_SLEEP" || status === "LOCKED_TASKS";
}

export function evaluateGate(input: GateInput): Gate {
  let { status, limitMinutes, capMinutes } = baseGate(input);
  if (isLocked(status) && input.emergencyMinutes !== null) {
    status = "OVERRIDDEN";
    limitMinutes = input.emergencyMinutes;
    capMinutes = Math.max(capMinutes, limitMinutes);
  }
  const remainingMinutes = Math.max(0, limitMinutes - input.usedMinutes);

  if (input.inSession) {
    // Начатая сессия идёт до конца, даже если шлюз тем временем закрылся.
    status = "IN_SESSION";
  } else if (!isLocked(status) && remainingMinutes === 0) {
    // Больничный без игрового банка — это отдых, а не исчерпанный лимит.
    if (status !== "REST" || limitMinutes > 0) status = "EXHAUSTED";
  }
  return { status, limitMinutes, remainingMinutes, capMinutes };
}
