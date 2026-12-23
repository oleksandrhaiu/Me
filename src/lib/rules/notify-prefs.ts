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
  "friends",
] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export interface NotifyPrefs extends Record<NotifyKind, boolean> {
  /** Во сколько приходит план на день. */
  dailyAt: string;
  /** Во сколько напомнить о неотмеченных привычках. */
  habitsAt: string;
  /** За сколько минут напоминать о задаче со временем, если не выбрано руками. */
  autoRemind: Remind | null;
  /** Тихие часы: от и до, можно через полночь. */
  quiet: boolean;
  quietFrom: string;
  quietTo: string;
  /** Что ответили на предложение включить уведомления, на любом устройстве. null — ещё не спрашивали. */
  asked: "on" | "off" | null;
}

/** Всё включено: без этого напоминаний никто не находит. Лишнее выключают по одному, тихие часы — по желанию. */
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
  friends: true,
  dailyAt: "09:00",
  habitsAt: "20:30",
  autoRemind: 0,
  quiet: false,
  quietFrom: "23:00",
  quietTo: "08:00",
  asked: null,
};

const TIMES = ["dailyAt", "habitsAt", "quietFrom", "quietTo"] as const;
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
  if (typeof row.quiet === "boolean") found.quiet = row.quiet;
  for (const key of TIMES) {
    const time = row[key];
    if (typeof time === "string" && TIME.test(time)) found[key] = time;
  }
  if (row.autoRemind === null || isRemind(row.autoRemind)) found.autoRemind = row.autoRemind;
  if (row.asked === null || row.asked === "on" || row.asked === "off") found.asked = row.asked;
  return found;
}

export function notifyOf(value: unknown): NotifyPrefs {
  const found = readNotify(value);
  return {
    ...DEFAULT_NOTIFY,
    ...found,
    // Время плана уже сохранено — значит, уведомления настраивали раньше, чем появилась эта отметка.
    asked: found.asked ?? (found.dailyAt ? "on" : null),
  };
}

/**
 * Что предложить на новом устройстве. Время плана и отказ — одни на аккаунт, а разрешение у каждого
 * браузера своё, поэтому на втором устройстве остаётся короткий вопрос. Приложению для Mac и Windows
 * (app) разрешение не нужно.
 */
export function notifyOffer(asked: NotifyPrefs["asked"], status: string): "full" | "short" | null {
  if (asked === "off" || (status !== "off" && status !== "app")) return null;
  if (asked === null) return "full";
  return status === "app" ? null : "short";
}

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
  friend: "friends",
};

export function isWanted(kind: string, prefs: NotifyPrefs): boolean {
  const key = SWITCH[kind.split(":")[0]];
  return key === undefined || prefs[key];
}

/** Идут ли тихие часы. Время — «23:30». Конец не входит: в 08:00 уже можно. */
export function isQuiet(time: string, { quiet, quietFrom, quietTo }: NotifyPrefs): boolean {
  if (!quiet) return false;
  return quietFrom <= quietTo
    ? quietFrom <= time && time < quietTo
    : quietFrom <= time || time < quietTo;
}

/** План на день, который попал в тихие часы, приходит сразу после них. */
export const dailyTime = (prefs: NotifyPrefs) =>
  isQuiet(prefs.dailyAt, prefs) ? prefs.quietTo : prefs.dailyAt;
