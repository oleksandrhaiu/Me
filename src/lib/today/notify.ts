import "server-only";
import { sendPush } from "@/lib/push/send";
import { dueNotifications } from "@/lib/rules/notifications";
import { zonedInstant } from "@/lib/rules/time";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "./context";
import { getTodayState } from "./state";

const TASKS_REMINDER = { from: "17:00:00", to: "20:00:00" };

/** Отправляет всё, что пора отправить. Запись в журнале не даёт сделать это дважды. */
export async function sendDueNotifications(userId: string) {
  const state = await getTodayState(userId);
  const due = dueNotifications(state, new Date(state.serverTime), {
    from: zonedInstant(state.dayDate, TASKS_REMINDER.from, state.timeZone),
    to: zonedInstant(state.dayDate, TASKS_REMINDER.to, state.timeZone),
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
