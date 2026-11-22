import "server-only";
import { sendPush } from "@/lib/push/send";
import { dueNotifications } from "@/lib/rules/notifications";
import { zonedInstant } from "@/lib/rules/time";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "./context";
import { getTodayState } from "./state";

const REMINDERS = {
  tasks: ["17:00:00", "20:00:00"],
  habits: ["20:30:00", "22:30:00"],
} as const;

/** Отправляет всё, что пора отправить. Запись в журнале не даёт сделать это дважды. */
export async function sendDueNotifications(userId: string) {
  const state = await getTodayState(userId);
  const period = ([from, to]: readonly [string, string]) => ({
    from: zonedInstant(state.dayDate, from, state.timeZone),
    to: zonedInstant(state.dayDate, to, state.timeZone),
  });
  const due = dueNotifications(state, new Date(state.serverTime), {
    tasks: period(REMINDERS.tasks),
    habits: period(REMINDERS.habits),
  });

  const db = createAdminClient();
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
