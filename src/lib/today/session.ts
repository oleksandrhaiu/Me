import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { isLocked } from "@/lib/rules/gate";
import { MIN_PLAY_MINUTES } from "@/lib/rules/play";
import { formatDuration } from "@/lib/rules/duration";
import { unwrap, type TodayContext } from "./context";
import { getTodayState } from "./state";
import { hasGames } from "@/lib/rules/prefs";

export interface PlayPlan {
  game: string;
  minutes: number;
}

export async function startSession(context: TodayContext, plan: PlayPlan) {
  const { gate, focus, dayDate, serverTime, closesAt } = await getTodayState(context);
  if (gate.status === "IN_SESSION") return;
  if (!hasGames(context.settings.points_mode)) {
    throw new RuleError(t("Игры выключены в настройках"));
  }
  if (gate.status === "EXHAUSTED") throw new RuleError(t("Заработанное время уже сыграно"));
  if (isLocked(gate.status)) throw new RuleError(t("Игровое время ещё не заработано"));
  if (focus.active) throw new RuleError(t("Сначала заверши фокус"));
  if (gate.remainingMinutes === 0) throw new RuleError(t("Пока болеешь, игр нет"));

  // Сессия не переходит в следующий день: там уже другой банк.
  const untilClose = Math.floor((Date.parse(closesAt) - Date.parse(serverTime)) / 60_000);
  const available = Math.min(gate.remainingMinutes, untilClose);
  if (plan.minutes > available) {
    throw new RuleError(t("Сейчас доступно {0}", formatDuration(Math.max(0, available))));
  }
  if (plan.minutes < Math.min(MIN_PLAY_MINUTES, available) || plan.minutes < 1) {
    throw new RuleError(t("Минимум {0}", formatDuration(MIN_PLAY_MINUTES)), 422);
  }

  // Причину и тягу больше не спрашиваем. Функция принимает null, но типы об этом не знают.
  const unknown = { p_motive: null, p_urge: null } as unknown as {
    p_motive: string;
    p_urge: number;
  };
  unwrap(
    await context.db.rpc("start_game_session", {
      ...unknown,
      p_user_id: context.userId,
      p_day_date: dayDate,
      p_source:
        gate.status === "PENALTY"
          ? "penalty"
          : gate.status === "OVERRIDDEN"
            ? "emergency"
            : "normal",
      p_minutes: plan.minutes,
      p_now: serverTime,
      p_game: plan.game,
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
