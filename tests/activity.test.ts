import { describe, expect, it } from "vitest";
import { ACTIVITY_WEEKS, activityOf, levelOf } from "@/lib/rules/activity";

describe("квадратики активности", () => {
  it("яркость растёт ступенями", () => {
    expect([0, 1, 2, 3, 4, 6, 7, 40].map(levelOf)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("серии задач и привычек считаются отдельно", () => {
    // 7 января 2026 — среда.
    const activity = activityOf(
      ["2026-01-07", "2026-01-06", "2026-01-06"],
      ["2026-01-06", "2026-01-05", "2026-01-04"],
      "2026-01-07",
    );
    expect(activity).toMatchObject({ tasks: 2, habits: 3, start: "2025-07-14", active: true });
    expect(activity.levels!).toHaveLength((ACTIVITY_WEEKS - 1) * 7 + 3);
    expect(activity.levels!.slice(-4)).toEqual([1, 1, 2, 1]);
  });

  it("пусто — нули, и ничего не горит", () => {
    const activity = activityOf([], [], "2026-01-07");
    expect(activity).toMatchObject({ tasks: 0, habits: 0, active: false });
    expect(Math.max(...activity.levels!)).toBe(0);
  });

  it("скрытое не считается нигде", () => {
    const noHabits = activityOf(["2026-01-07"], null, "2026-01-07", { rate: 80 });
    expect(noHabits).toMatchObject({ tasks: 1, habits: null, rate: null, active: true });
    expect(noHabits.levels!.at(-1)).toBe(1);
    expect(activityOf(["2026-01-07"], [], "2026-01-07", { squares: false }).levels).toBeNull();
    expect(activityOf(null, null, "2026-01-07")).toMatchObject({ levels: null, active: false });
  });
});
