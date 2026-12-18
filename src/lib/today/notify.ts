import "server-only";
import { isLocale } from "@/lib/i18n";
import { languageOf, withLanguage } from "@/lib/i18n/server";
import { sendPush } from "@/lib/push/send";
import { dueNotifications } from "@/lib/rules/notifications";
import { zonedInstant } from "@/lib/rules/time";
import { loadContext, unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";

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

  for (const { kind, title, body, sessionId } of due) {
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
