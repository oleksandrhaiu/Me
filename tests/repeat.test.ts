import { describe, expect, it } from "vitest";
import { nextRepeat, readTime } from "@/lib/rules/repeat";

describe("повтор дела", () => {
  // 2026-12-18 — пятница.
  const today = "2026-12-18";

  it("считает следующий раз после сегодня", () => {
    expect(nextRepeat(today, "daily", today)).toBe("2026-12-19");
    expect(nextRepeat(today, "weekdays", today)).toBe("2026-12-21");
    expect(nextRepeat(today, "weekly", today)).toBe("2026-12-25");
    expect(nextRepeat("2026-12-10", "daily", today)).toBe("2026-12-19");
  });

  it("месяц вперёд не перепрыгивает короткий месяц", () => {
    expect(nextRepeat("2027-01-31", "monthly", "2027-01-31")).toBe("2027-02-28");
    expect(nextRepeat(today, "monthly", today)).toBe("2027-01-18");
  });

  it("принимает только время часы:минуты", () => {
    expect(readTime("09:05")).toBe("09:05");
    expect(readTime(null)).toBeNull();
    expect(() => readTime("24:00")).toThrow();
  });
});
