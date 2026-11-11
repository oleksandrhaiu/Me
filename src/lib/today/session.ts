import "server-only";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "./context";
import { getTodayState } from "./state";

export async function startSession(userId: string) {
  const { gate, dayDate, serverTime } = await getTodayState(userId);
  if (gate.status === "IN_SESSION") return;
  if (gate.status === "EXHAUSTED") throw new RuleError("Игровой лимит на сегодня исчерпан");
  if (gate.status !== "UNLOCKED" && gate.status !== "PENALTY") throw new RuleError("Шлюз закрыт");

  unwrap(
    await createAdminClient().rpc("start_game_session", {
      p_user_id: userId,
      p_day_date: dayDate,
      p_source: gate.status === "PENALTY" ? "penalty" : "normal",
      p_granted_minutes: gate.limitMinutes,
      p_now: serverTime,
    }),
  );
}

export async function stopSession(userId: string) {
  unwrap(
    await createAdminClient().rpc("finish_game_session", {
      p_user_id: userId,
      p_now: new Date().toISOString(),
      p_manual: true,
    }),
  );
}
