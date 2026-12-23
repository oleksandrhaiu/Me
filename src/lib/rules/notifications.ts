import { isPressing } from "./habit-week";
import { withEmoji } from "@/lib/rules/emoji";
import { plural, t } from "@/lib/i18n";
import type { TodayState } from "@/lib/today/types";
import { formatDuration } from "./duration";
import { DAY_GOAL_POINTS } from "./points";
import { isResting } from "./sleep";

export type NotificationKind =
  | "daily"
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
  | "dayDate"
  | "mode"
  | "gate"
  | "sleep"
  | "nextSleep"
  | "habits"
  | "points"
  | "session"
  | "expiredSession"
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
  const add = (
    kind: NotificationKind,
    title: string,
    body: string,
    sessionId: string | null = null,
  ) => due.push({ kind, title, body, sessionId });

  const { nextSleep, session, expiredSession, gate, points, habits, mode } = state;
  const isNow = ({ from, to }: Period) => from <= now && now < to;

  if (nextSleep.isOpen && nextSleep.kind === "wake") {
    // На больничном окна сна не действуют, а кто лёг под утро, пусть спит: будить незачем.
    if (mode !== "sick" && !isResting(state, now.getTime()))
      add("wake_open", t("Доброе утро"), t("Отметь подъём"));
  } else if (nextSleep.isOpen) {
    const left = Math.ceil((Date.parse(nextSleep.closesAt) - now.getTime()) / MINUTE);
    if (left > 30) add("bed_open", t("Скоро спать"), t("Отметь отбой, когда ляжешь"));
    else
      add("bed_closing", t("Пора спать"), t("Отбой можно отметить ещё {0}", formatDuration(left)));
  }

  if (gate.status === "LOCKED_TASKS" && mode === "normal") {
    const left = DAY_GOAL_POINTS - points.total;
    if (left > 0 && isNow(reminders.tasks)) {
      add("tasks_left", t("До игр немного"), t("Ещё {0}", plural(left, "очко|очка|очков")));
    }
  }

  const habitsLeft = habits.filter((habit) => isPressing(habit, state.dayDate));
  if (habitsLeft.length > 0 && isNow(reminders.habits)) {
    add(
      "habits_left",
      t("Привычки"),
      t("Осталось отметить: {0}", habitsLeft.map(withEmoji).join(", ")),
    );
  }

  if (gate.status === "UNLOCKED" && gate.remainingMinutes === gate.limitMinutes) {
    add("gate_open", t("Можно поиграть"), t("Доступно {0}", formatDuration(gate.limitMinutes)));
  }

  if (session) {
    const left = (Date.parse(session.endsAt) - now.getTime()) / MINUTE;
    if (left > 0 && left <= 2 && session.plannedMinutes > 2) {
      add("session_2", t("Осталось 2 минуты"), t("Пора закругляться"), session.id);
    } else if (left > 2 && left <= 10 && session.plannedMinutes > 10) {
      add("session_10", t("Осталось 10 минут"), t("Новый матч уже не успеть"), session.id);
    }
  }
  if (expiredSession) {
    add(
      "session_end",
      t("Время вышло"),
      t("Если идёт матч, доиграй и закрывай"),
      expiredSession.id,
    );
  }

  return due;
}
