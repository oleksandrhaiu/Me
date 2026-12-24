import { formatShortDay } from "@/components/today/format";
import { t } from "@/lib/i18n";
import type { TodayState } from "@/lib/today/types";
import { dailyPlan } from "./daily-plan";
import { withEmoji } from "./emoji";
import { isIdle } from "./habit-week";
import { dailyTime } from "./notify-prefs";
import { addDays, zonedClock, zonedInstant } from "./time";

/** Напоминание опоздало больше чем на столько — уже не шлём. */
const LATE_MS = 30 * 60_000;

/** Время напоминания пришло и ещё не устарело. */
const isTime = (sendAt: number, now: number) => now >= sendAt && now - sendAt <= LATE_MS;

/** Дела со временем и напоминанием, которым пора напомнить. */
export function taskReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  return state.tasks.flatMap((task) => {
    if (task.done || task.archived || !task.day || !task.time) return [];
    const at = zonedInstant(task.day, task.time, state.timeZone).getTime();
    // Пора сразу двум — говорим один раз, ближайшим к сроку.
    const minutes = (task.reminds ?? []).find((item) => isTime(at - item * 60_000, now));
    if (minutes === undefined) return [];
    const when = `${formatShortDay(task.day, state.dayDate)}, ${task.time}`;
    return [
      {
        kind: `task:${task.id}:${minutes}`,
        title: task.title,
        body: when,
        sessionId: null,
        day: task.day,
      },
    ];
  });
}

/** Когда сегодня будет столько времени. До закрытия дня — это уже ночь следующей даты. */
export function clockToday(state: TodayState, time: string): number {
  const closes = zonedClock(new Date(state.closesAt), state.timeZone);
  const dayStart = zonedInstant(state.dayDate, closes, state.timeZone).getTime();
  const at = zonedInstant(state.dayDate, time, state.timeZone).getTime();
  return at < dayStart
    ? zonedInstant(addDays(state.dayDate, 1), time, state.timeZone).getTime()
    : at;
}

/** Привычки со своим временем: ещё не отмечены, а время пришло. */
export function habitReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  return state.habits.flatMap((habit) => {
    if (habit.done || isIdle(habit, state.dayDate)) return [];
    const time = habit.reminds?.findLast((item) => isTime(clockToday(state, item), now));
    if (!time) return [];
    const body = t("Пора отметить привычку");
    return [
      {
        kind: `habit:${habit.id}:${time.replace(":", "")}`,
        title: withEmoji(habit),
        body,
        sessionId: null,
      },
    ];
  });
}

/** Утром в выбранное время: что на сегодня и что просрочено (rules/daily-plan.ts). */
export function morningPlan(state: TodayState) {
  const now = Date.parse(state.serverTime);
  const sendAt = clockToday(state, dailyTime(state.prefs.notify));
  if (now < sendAt || now - sendAt > LATE_MS) return [];
  const plan = dailyPlan(state.tasks, state.dayDate);
  return plan ? [{ kind: "daily", ...plan, sessionId: null }] : [];
}

/** Фокус закончился, а приложение закрыто. */
export const focusNotice = ({ id, title }: { id: string; title: string | null }) => ({
  kind: `focus:${id}`,
  title: t("Фокус завершён"),
  body: title ?? t("Сделай перерыв"),
  sessionId: null,
});

export const friendNotice = ({ user_id, name }: { user_id: string; name: string }) => ({
  kind: `friend:${user_id}`,
  title: t("Заявка в друзья"),
  body: name,
  sessionId: null,
});
