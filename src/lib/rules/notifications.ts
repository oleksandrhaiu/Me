import type { TodayState } from "@/lib/today/types";
import { formatDuration } from "./duration";
import { MIN_FOCUS_MINUTES } from "./points";

export type NotificationKind =
  | "bed_open"
  | "bed_closing"
  | "wake_open"
  | "tasks_left"
  | "habits_left"
  | "gate_open"
  | "session_10"
  | "session_2"
  | "session_end";

export interface DueNotification {
  kind: NotificationKind;
  title: string;
  body: string;
  sessionId: string | null;
}

interface Period {
  from: Date;
  to: Date;
}

const MINUTE = 60_000;

type NotificationInput = Pick<
  TodayState,
  "mode" | "gate" | "nextSleep" | "habits" | "points" | "session" | "expiredSession"
>;

/**
 * Уведомления, которые уместны прямо сейчас. Повторную отправку отсекает
 * notification_log, поэтому здесь важен только промежуток, когда событие актуально.
 * reminders — когда напоминать о незакрытых задачах и привычках.
 */
export function dueNotifications(
  state: NotificationInput,
  now: Date,
  reminders: { tasks: Period; habits: Period },
): DueNotification[] {
  const due: DueNotification[] = [];
  const add = (kind: NotificationKind, title: string, body: string, sessionId: string | null = null) =>
    due.push({ kind, title, body, sessionId });

  const { nextSleep, session, expiredSession, gate, points, habits, mode } = state;
  const isNow = ({ from, to }: Period) => from <= now && now < to;

  if (nextSleep.isOpen && nextSleep.kind === "wake") {
    // На больничном окна сна не действуют, будить незачем.
    if (mode !== "sick") add("wake_open", "Доброе утро", "Нажми «Я проснулся»");
  } else if (nextSleep.isOpen) {
    const left = Math.ceil((Date.parse(nextSleep.closesAt) - now.getTime()) / MINUTE);
    if (left > 30) add("bed_open", "Пора готовиться ко сну", "Окно отбоя открылось");
    else add("bed_closing", "Скоро дедлайн сна", `Осталось минут: ${left}. Нажми «Я спать»`);
  }

  if (gate.status === "LOCKED_TASKS" && mode === "normal") {
    const left = MIN_FOCUS_MINUTES - points.focusMinutes;
    if (left > 0 && isNow(reminders.tasks)) {
      add("tasks_left", "Игры пока закрыты", `Осталось минут фокуса: ${left}`);
    }
  }

  const habitsLeft = habits.filter((habit) => !habit.done).length;
  if (habitsLeft > 0 && isNow(reminders.habits)) {
    add("habits_left", "Привычки дня", `Осталось отметить: ${habitsLeft}`);
  }

  if (gate.status === "UNLOCKED" && gate.remainingMinutes === gate.limitMinutes) {
    add("gate_open", "Игры открыты", `Заработано: ${formatDuration(gate.limitMinutes)}`);
  }

  if (session) {
    const left = (Date.parse(session.endsAt) - now.getTime()) / MINUTE;
    if (left > 0 && left <= 2 && session.plannedMinutes > 2) {
      add("session_2", "Осталось 2 минуты", "Заканчивай игру", session.id);
    } else if (left > 2 && left <= 10 && session.plannedMinutes > 10) {
      add("session_10", "Осталось 10 минут", "Новый матч уже не успеть", session.id);
    }
  }
  if (expiredSession) {
    add("session_end", "Время вышло", "Запланированное время закончилось", expiredSession.id);
  }

  return due;
}
