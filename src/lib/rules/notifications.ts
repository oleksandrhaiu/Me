import type { TodayState } from "@/lib/today/types";

export type NotificationKind =
  | "bed_open"
  | "bed_closing"
  | "wake_open"
  | "tasks_left"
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

const MINUTE = 60_000;

type NotificationInput = Pick<
  TodayState,
  "mode" | "gate" | "nextSleep" | "tasks" | "session" | "expiredSession"
>;

/**
 * Уведомления, которые уместны прямо сейчас. Повторную отправку отсекает
 * notification_log, поэтому здесь важен только промежуток, когда событие актуально.
 * tasksReminder — начало и конец напоминания о незакрытых задачах.
 */
export function dueNotifications(
  state: NotificationInput,
  now: Date,
  tasksReminder: { from: Date; to: Date },
): DueNotification[] {
  const due: DueNotification[] = [];
  const add = (kind: NotificationKind, title: string, body: string, sessionId: string | null = null) =>
    due.push({ kind, title, body, sessionId });

  const { nextSleep, session, expiredSession, gate, tasks, mode } = state;

  if (nextSleep.isOpen && nextSleep.kind === "wake") {
    add("wake_open", "Доброе утро", "Нажми «Я проснулся»");
  } else if (nextSleep.isOpen) {
    const left = Math.ceil((Date.parse(nextSleep.closesAt) - now.getTime()) / MINUTE);
    if (left > 30) add("bed_open", "Пора готовиться ко сну", "Окно отбоя открылось");
    else add("bed_closing", "Скоро дедлайн сна", `Осталось минут: ${left}. Нажми «Я спать»`);
  }

  if (gate.status === "LOCKED_TASKS" && mode === "normal") {
    const open = tasks.items.filter((task) => !task.done).length;
    if (open > 0 && tasksReminder.from <= now && now < tasksReminder.to) {
      add("tasks_left", "Шлюз закрыт", `Осталось закрыть задач: ${open}`);
    }
  }

  if (gate.status === "UNLOCKED" && gate.remainingMinutes === gate.limitMinutes) {
    add("gate_open", "Шлюз открыт", `Игровой лимит: ${gate.limitMinutes} мин`);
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
    add("session_end", "Время вышло", "Игровой лимит исчерпан", expiredSession.id);
  }

  return due;
}
