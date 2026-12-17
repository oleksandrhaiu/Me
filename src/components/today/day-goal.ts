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
        `Можно играть ${formatDuration(gate.remainingMinutes)}`,
        left > 0 ? `до цели ${formatPoints(left)}` : "цель дня есть",
      ]
    : !earned
      ? [`Ещё ${formatPoints(left)}`, gate.capMinutes > 0 ? "и можно играть" : "до цели дня"]
      : onlyWake
        ? ["Отметь подъём", "и можно играть"]
        : gate.limitMinutes === 0 && gate.capMinutes > 0
          ? ["Сделай любое дело", "и можно играть"]
          : ["Цель дня есть", gate.limitMinutes > 0 ? "время сыграно" : "сегодня без игр"];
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
