import { describe, expect, it } from "vitest";
import { habitStats, runUntil } from "@/lib/rules/habit-stats";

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

describe("привычка по дням недели", () => {
  // 2026-12-14 — понедельник, 2026-12-18 — пятница.
  it("выходные не рвут серию и не считаются в силе", () => {
    const stats = habitStats(
      ["2026-12-14", "2026-12-16", "2026-12-18"],
      "2026-12-18",
      "2026-12-14",
      [1, 3, 5],
    );
    expect(stats.bestRun).toBe(3);
    expect(stats.strength).toBe(1);
    expect(stats.weeks.at(-1)![1].done).toBeNull();
  });
});

describe("привычка со сроком", () => {
  const period = { starts: "2026-12-01", ends: "2026-12-04" };
  const days = ["2026-12-01", "2026-12-02", "2026-12-04"];

  it("после срока сила не падает, а дни вне его не пропуски", () => {
    const stats = habitStats(days, "2027-03-01", "2026-12-01", null, period);
    expect(stats.strength).toBeCloseTo(3 / 4);
    expect(habitStats(days, "2026-12-06", "2026-12-01", null, period).weeks.at(-1)!.at(-1)).toEqual(
      {
        day: "2026-12-06",
        done: null,
      },
    );
  });

  it("дни после срока серию не рвут", () => {
    expect(runUntil(["2026-12-03", "2026-12-04"], "2026-12-09", null, new Set(), period)).toBe(2);
    expect(runUntil(["2026-12-03", "2026-12-04"], "2026-12-09", null, new Set())).toBe(0);
  });
});
