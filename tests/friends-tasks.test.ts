import { describe, expect, it } from "vitest";
import { fireOf } from "@/components/people/fire";
import { daysInRow } from "@/lib/rules/progress";

describe("друзья без очков", () => {
  it("дни с задачами подряд: повторы не в счёт, пустое сегодня стрик не рвёт", () => {
    const days = ["2026-01-05", "2026-01-05", "2026-01-04", "2026-01-03", "2026-01-01"];
    expect(daysInRow(days, "2026-01-05")).toBe(3);
    expect(daysInRow(days, "2026-01-06")).toBe(3);
    expect(daysInRow(days, "2026-01-07")).toBe(0);
    expect(daysInRow([], "2026-01-05")).toBe(0);
  });

  it("горит за сделанное сегодня, неделя подряд — фиолетовым", () => {
    expect(fireOf({ active: false, streak: 9 })).toBeNull();
    expect(fireOf({ active: true, streak: 6 })).toBe("warm");
    expect(fireOf({ active: true, streak: 7 })).toBe("hot");
  });
});
