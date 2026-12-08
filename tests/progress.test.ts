import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/rules/csv";
import { dayColor, monthGrid, shiftMonth, weeklyMinutes, weekStart } from "@/lib/rules/progress";

describe("цвет дня", () => {
  const color = (mode: string, sleep_status: string, slots_done: number, slots_total = 3) =>
    dayColor({ mode, sleep_status, slots_done, slots_total });

  it("будни", () => {
    expect(color("normal", "ok", 3)).toBe("green");
    expect(color("normal", "ok", 2)).toBe("yellow");
    expect(color("normal", "ok", 2, 2)).toBe("yellow");
    expect(color("normal", "ok", 0)).toBe("red");
    expect(color("normal", "failed", 3)).toBe("red");
  });

  it("режимы отдыха", () => {
    expect(color("sick", "failed", 0, 0)).toBe("gray");
    expect(color("grace", "failed", 3)).toBe("gray");
    expect(color("weekend", "ok", 0, 0)).toBe("green");
    expect(color("weekend", "failed", 0, 0)).toBe("red");
  });
});

describe("календарь", () => {
  it("неделя начинается с понедельника", () => {
    expect(weekStart("2026-03-08")).toBe("2026-03-02");
    expect(weekStart("2026-03-09")).toBe("2026-03-09");
  });

  it("сетка месяца", () => {
    const grid = monthGrid("2026-12"); // 1 декабря 2026 — вторник
    expect(grid.slice(0, 2)).toEqual([null, "2026-12-01"]);
    expect(grid.at(-1)).toBe("2026-12-31");
    expect(monthGrid("2028-02").at(-1)).toBe("2028-02-29");
  });

  it("переход через год", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});

it("игровое время складывается по неделям", () => {
  const banks = [
    { day_date: "2026-03-01", used_minutes: 50 },
    { day_date: "2026-03-02", used_minutes: 120 },
    { day_date: "2026-03-08", used_minutes: 30 },
  ];
  expect(weeklyMinutes(banks, "2026-03-04", 3)).toEqual([
    { start: "2026-03-02", end: "2026-03-08", minutes: 150 },
    { start: "2026-02-23", end: "2026-03-01", minutes: 50 },
    { start: "2026-02-16", end: "2026-02-22", minutes: 0 },
  ]);
});

it("CSV экранирует кавычки, переносы и формулы", () => {
  expect(toCsv(["a", "b"], [['Он сказал: "да", и ушёл', "=1+1"], [null, -5], ["x\ny", true]])).toBe(
    '﻿a,b\r\n"Он сказал: ""да"", и ушёл",\'=1+1\r\n,-5\r\n"x\ny",true\r\n',
  );
});
