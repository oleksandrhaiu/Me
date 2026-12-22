import "server-only";
import { isLocale, t } from "@/lib/i18n";
import { languageOf, withLanguage } from "@/lib/i18n/server";
import { sendPush } from "@/lib/push/send";
import { dueNotifications } from "@/lib/rules/notifications";
import { addDays, zonedInstant } from "@/lib/rules/time";
import { loadContext, unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";
import type { TodayState } from "./types";
import { formatShortDay } from "@/components/today/format";

/** Напоминание опоздало больше чем на столько — уже не шлём. */
const LATE_MS = 30 * 60_000;

/** Дела со временем и напоминанием, которым пора напомнить. */
function taskReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  return state.tasks.flatMap((task) => {
    if (task.done || task.archived || !task.day || !task.time || task.remind == null) return [];
    const at = zonedInstant(task.day, task.time, state.timeZone).getTime();
    const sendAt = at - task.remind * 60_000;
    if (now < sendAt || now - sendAt > LATE_MS) return [];
    const when = `${formatShortDay(task.day, state.dayDate)}, ${task.time}`;
    return [{ kind: `task:${task.id}`, title: task.title, body: when, sessionId: null }];
  });
}

/** Привычки со своим временем: ещё не отмечены, а время пришло. */
function habitReminders(state: TodayState) {
  const now = Date.parse(state.serverTime);
  const dayStart = Date.parse(state.closesAt) - 24 * 60 * 60_000;
  return state.habits.flatMap((habit) => {
    if (habit.done || habit.rest || !habit.remind) return [];
    let sendAt = zonedInstant(state.dayDate, habit.remind, state.timeZone).getTime();
    // Время до закрытия дня — уже ночь следующей даты.
    if (sendAt < dayStart) {
      sendAt = zonedInstant(addDays(state.dayDate, 1), habit.remind, state.timeZone).getTime();
    }
    if (now < sendAt || now - sendAt > LATE_MS) return [];
    const body = t("Пора отметить привычку");
    return [{ kind: `habit:${habit.id}`, title: habit.name, body, sessionId: null }];
  });
}

const REMINDERS = {
  tasks: ["17:00:00", "20:00:00"],
  habits: ["20:30:00", "22:30:00"],
} as const;

/** Отправляет всё, что пора отправить. Запись в журнале не даёт сделать это дважды. */
export async function sendDueNotifications(userId: string) {
  const context = await loadContext(userId);
  const { data } = await context.db
    .from("profiles")
    .select("locale")
    .eq("user_id", userId)
    .maybeSingle();
  // Запрос пришёл от планировщика, поэтому язык берём у получателя.
  return withLanguage(languageOf(isLocale(data?.locale) ? data.locale : "en"), () => send(context));
}

async function send(context: TodayContext) {
  const { db, userId } = context;
  const state = await getTodayState(context);
  const period = ([from, to]: readonly [string, string]) => ({
    from: zonedInstant(state.dayDate, from, state.timeZone),
    to: zonedInstant(state.dayDate, to, state.timeZone),
  });
  const due = dueNotifications(state, new Date(state.serverTime), {
    tasks: period(REMINDERS.tasks),
    habits: period(REMINDERS.habits),
  });

  for (const { kind, title, body, sessionId } of [
    ...due,
    ...taskReminders(state),
    ...habitReminders(state),
  ]) {
    const inserted = unwrap(
      await db
        .from("notification_log")
        .upsert(
          { user_id: userId, day_date: state.dayDate, kind, title, body, session_id: sessionId },
          { onConflict: "user_id,kind,day_date,session_id", ignoreDuplicates: true },
        )
        .select("id"),
    );
    if (inserted?.length) await sendPush(userId, { kind, title, body });
  }
}
