import type { DayMode, Gate, GraceTarget } from "@/lib/rules/gate";
import type { NotificationKind } from "@/lib/rules/notifications";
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

export interface TodayHabit {
  id: string;
  name: string;
  done: boolean;
  /** Стрик вместе с сегодняшней отметкой. */
  streak: number;
  best: number;
}

export interface Notice {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  sentAt: string;
}

/** Состояние дня, которое сервер отдаёт всем клиентам. */
export interface TodayState {
  serverTime: string;
  timeZone: string;
  dayDate: string;
  closesAt: string;
  mode: DayMode;
  grace: { target: GraceTarget | null; left: number };
  emergency: {
    left: number;
    grantsMinutes: number;
    costStreak: number;
    costBankMinutes: number;
  };
  weekendBankMinutes: number;
  habits: TodayHabit[];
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
  session: { id: string; startedAt: string; endsAt: string; plannedMinutes: number } | null;
  /** Сессия, время которой вышло только что: по ней звучит сигнал. */
  expiredSession: { id: string; endedAt: string } | null;
  /** Недавние уведомления по расписанию, чтобы показать их и внутри приложения. */
  notices: Notice[];
}
