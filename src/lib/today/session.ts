import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isLocked } from "@/lib/rules/gate";
import { unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";

export async function startSession(context: TodayContext) {
  const { gate, dayDate, serverTime, closesAt } = await getTodayState(context);
  if (gate.status === "IN_SESSION") return;
  if (gate.status === "EXHAUSTED") throw new RuleError("Игровой лимит на сегодня исчерпан");
  if (isLocked(gate.status)) throw new RuleError("Шлюз закрыт");
  if (gate.remainingMinutes === 0) throw new RuleError("На больничном игр нет");

  // Сессия не переходит в следующий день: там уже другой банк.
  const untilClose = Math.floor((Date.parse(closesAt) - Date.parse(serverTime)) / 60_000);
  const minutes = Math.min(gate.remainingMinutes, untilClose);
  if (minutes < 1) throw new RuleError("День вот-вот закроется");

  unwrap(
    await context.db.rpc("start_game_session", {
      p_user_id: context.userId,
      p_day_date: dayDate,
      p_source:
        gate.status === "PENALTY"
          ? "penalty"
          : gate.status === "OVERRIDDEN"
            ? "emergency"
            : "normal",
      p_minutes: minutes,
      p_now: serverTime,
    }),
  );
}

export async function stopSession({ db, userId, now }: TodayContext) {
  unwrap(
    await db.rpc("finish_game_session", {
      p_user_id: userId,
      p_now: now.toISOString(),
      p_manual: true,
    }),
  );
}
