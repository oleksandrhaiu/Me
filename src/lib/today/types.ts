import type { DayMode, Gate } from "@/lib/rules/gate";
import type { SleepKind, SleepStatus } from "@/lib/rules/sleep";

export interface TodayTask {
  id: string;
  title: string;
  isImportant: boolean;
  done: boolean;
  note: string | null;
  carryCount: number;
  keepReason: string | null;
  needsDecision: boolean;
}

/** Состояние дня, которое сервер отдаёт всем клиентам. */
export interface TodayState {
  serverTime: string;
  timeZone: string;
  dayDate: string;
  mode: DayMode;
  gate: Gate;
  sleep: {
    status: SleepStatus;
    bedtimeAt: string | null;
    wakeAt: string | null;
    durationMinutes: number | null;
    goalMinutes: number;
  };
  nextSleep: {
    kind: SleepKind;
    opensAt: string;
    closesAt: string;
    isOpen: boolean;
  };
  tasks: {
    items: TodayTask[];
    locksAt: string;
    canEdit: boolean;
  };
}
