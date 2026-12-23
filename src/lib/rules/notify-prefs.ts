import { isRemind, type Remind } from "./repeat";

/** Уведомления, которые можно выключить по одному. Новое — сюда и в settings/notify-settings.tsx. */
export const NOTIFY_KINDS = [
  "task",
  "daily",
  "habit",
  "habitsLeft",
  "focus",
  "bed",
  "bedClosing",
  "wake",
  "tasksLeft",
  "gate",
  "session",
  "sessionEnd",
] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export interface NotifyPrefs extends Record<NotifyKind, boolean> {
  /** Во сколько приходит план на день. */
  dailyAt: string;
  /** Во сколько напомнить о неотмеченных привычках. */
  habitsAt: string;
  /** За сколько минут напоминать о задаче со временем, если не выбрано руками. */
  autoRemind: Remind | null;
}

/** Всё включено: без этого напоминаний никто не находит. Лишнее выключают по одному. */
export const DEFAULT_NOTIFY: NotifyPrefs = {
  task: true,
  daily: true,
  habit: true,
  habitsLeft: true,
  focus: true,
  bed: true,
  bedClosing: true,
  wake: true,
  tasksLeft: true,
  gate: true,
  session: true,
  sessionEnd: true,
  dailyAt: "09:00",
  habitsAt: "20:30",
  autoRemind: 0,
};

const TIMES = ["dailyAt", "habitsAt"] as const;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Из базы или запроса. Незнакомое и неверное пропускает: останется как по умолчанию. */
export function readNotify(value: unknown): Partial<NotifyPrefs> {
  if (typeof value !== "object" || value === null) return {};
  const row = value as Record<string, unknown>;
  const found: Partial<NotifyPrefs> = {};
  for (const kind of NOTIFY_KINDS) {
    const on = row[kind];
    if (typeof on === "boolean") found[kind] = on;
  }
  for (const key of TIMES) {
    const time = row[key];
    if (typeof time === "string" && TIME.test(time)) found[key] = time;
  }
  if (row.autoRemind === null || isRemind(row.autoRemind)) found.autoRemind = row.autoRemind;
  return found;
}

export const notifyOf = (value: unknown): NotifyPrefs => ({
  ...DEFAULT_NOTIFY,
  ...readNotify(value),
});

/** Какой настройке подчиняется вид уведомления. У задач, привычек и фокуса в нём ещё и номер. */
const SWITCH: Record<string, NotifyKind> = {
  task: "task",
  daily: "daily",
  habit: "habit",
  habits_left: "habitsLeft",
  focus: "focus",
  bed_open: "bed",
  bed_closing: "bedClosing",
  wake_open: "wake",
  tasks_left: "tasksLeft",
  gate_open: "gate",
  session_10: "session",
  session_2: "session",
  session_end: "sessionEnd",
};

export function isWanted(kind: string, prefs: NotifyPrefs): boolean {
  const key = SWITCH[kind.split(":")[0]];
  return key === undefined || prefs[key];
}
