import { t } from "@/lib/i18n";
import { isLocked } from "@/lib/rules/gate";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import type { TodayState } from "@/lib/today/types";
import { formatDuration, formatPoints } from "./format";

/** Цель дня словами: сколько осталось и что мешает играть. */
export function dayGoal({ points, gate, sleep, grace }: TodayState) {
  const left = Math.max(0, DAY_GOAL_POINTS - points.total);
  const earned = left === 0 || grace.target === "slots";
  const canPlay = !isLocked(gate.status) && gate.remainingMinutes > 0;
  const onlyWake = earned && sleep.status === "pending";
  const [title, note] = canPlay
    ? [
        t("Можно играть {0}", formatDuration(gate.remainingMinutes)),
        left > 0 ? t("до цели {0}", formatPoints(left)) : t("цель дня есть"),
      ]
    : !earned
      ? [
          t("Ещё {0}", formatPoints(left)),
          gate.capMinutes > 0 ? t("и можно играть") : t("до цели дня"),
        ]
      : onlyWake
        ? [t("Отметь подъём"), t("и можно играть")]
        : gate.limitMinutes === 0 && gate.capMinutes > 0
          ? [t("Сделай любое дело"), t("и можно играть")]
          : [t("Цель дня есть"), gate.limitMinutes > 0 ? t("время сыграно") : t("сегодня без игр")];
  return {
    left,
    canPlay,
    onlyWake,
    title,
    note,
    /** Доля цели от 0 до 1. */
    part: Math.min(1, points.total / DAY_GOAL_POINTS),
  };
}
