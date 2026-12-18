import { describe, expect, it } from "vitest";
import { habitStats } from "@/lib/rules/habit-stats";

describe("статистика привычки", () => {
  // 2026-12-17 — четверг.
  const today = "2026-12-17";

  it("считает серии, силу за 30 дней и дни недели", () => {
    const days = [
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-10",
      "2026-12-16",
      "2026-12-17",
    ];
    const stats = habitStats(days, today, "2026-11-01");
    expect(stats.total).toBe(6);
    expect(stats.bestRun).toBe(3);
    expect(stats.strength).toBeCloseTo(6 / 30);
    // Вт 1, Ср 2, Чт 3.
    expect(stats.weekdays).toEqual([0, 1, 2, 3, 0, 0, 0]);
  });

  it("молодая привычка считается с первого дня, а будущее и прошлое до неё пусты", () => {
    const stats = habitStats(["2026-12-16", "2026-12-17"], today, "2026-12-15");
    expect(stats.strength).toBeCloseTo(2 / 3);
    const last = stats.weeks.at(-1)!;
    expect(last.map(({ done }) => done)).toEqual([null, false, true, true, null, null, null]);
  });
});
