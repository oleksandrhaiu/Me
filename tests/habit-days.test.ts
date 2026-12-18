import { describe, expect, it } from "vitest";
import { isHabitDay, readWeekdays, weekdayOf } from "@/lib/rules/habit-days";

describe("дни недели привычки", () => {
  it("считает день недели с понедельника", () => {
    expect(weekdayOf("2026-12-14")).toBe(1);
    expect(weekdayOf("2026-12-20")).toBe(7);
    expect(isHabitDay([1, 3, 5], "2026-12-16")).toBe(true);
    expect(isHabitDay([1, 3, 5], "2026-12-17")).toBe(false);
    expect(isHabitDay(null, "2026-12-17")).toBe(true);
  });

  it("читает дни из запроса", () => {
    expect(readWeekdays([5, 1, 3, 3])).toEqual([1, 3, 5]);
    expect(readWeekdays([1, 2, 3, 4, 5, 6, 7])).toBeNull();
    expect(readWeekdays(null)).toBeNull();
    expect(readWeekdays([])).toBeUndefined();
    expect(readWeekdays([0])).toBeUndefined();
    expect(readWeekdays("пн")).toBeUndefined();
  });
});
