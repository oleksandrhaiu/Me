import { describe, expect, it } from "vitest";
import { formatDayRange } from "@/components/today/format";
import { overdueSince } from "@/components/today/lists";
import type { TodayTask } from "@/lib/today/types";

describe("диапазон дней", () => {
  it("месяц пишется один раз, если он общий", () => {
    expect(formatDayRange("2026-11-16", "2026-11-22")).toBe("16–22 нояб.");
    expect(formatDayRange("2026-11-30", "2026-12-06")).toBe("30 нояб. – 6 дек.");
  });
});

describe("с какого дня дело просрочено", () => {
  const task = (extra: Partial<TodayTask>) =>
    ({ done: false, day: "2026-12-21", carriedFrom: null, ...extra }) as TodayTask;

  it("перенесённое показывает исходный день, выбранное на сегодня — нет", () => {
    expect(overdueSince(task({ carriedFrom: "2026-12-20" }), "2026-12-21")).toBe("2026-12-20");
    expect(overdueSince(task({}), "2026-12-21")).toBeNull();
    expect(overdueSince(task({ day: "2026-12-19" }), "2026-12-21")).toBe("2026-12-19");
  });
});
