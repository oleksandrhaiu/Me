import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/rules/csv";
import { byWeeks, dayColor, monthGrid, shiftMonth, weekStart } from "@/lib/rules/progress";

describe("цвет дня", () => {
  const color = (mode: string, sleep_status: string, points: number) =>
    dayColor({ mode, sleep_status, points });

  it("будни", () => {
    expect(color("normal", "ok", 30)).toBe("green");
    expect(color("normal", "ok", 29)).toBe("yellow");
    expect(color("normal", "ok", 0)).toBe("red");
    expect(color("normal", "failed", 30)).toBe("red");
  });

  it("режимы отдыха", () => {
    expect(color("sick", "failed", 0)).toBe("gray");
    expect(color("grace", "failed", 30)).toBe("gray");
    expect(color("weekend", "ok", 0)).toBe("green");
    expect(color("weekend", "failed", 0)).toBe("red");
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

it("фокус и игры складываются по неделям", () => {
  const games = [
    { day: "2026-03-01", minutes: 50 },
    { day: "2026-03-02", minutes: 120 },
    { day: "2026-03-08", minutes: 30 },
  ];
  const focus = [
    { day: "2026-03-02", seconds: 90 },
    { day: "2026-03-03", seconds: 30 },
  ];
  expect(byWeeks(focus, games, "2026-03-04", 3)).toEqual([
    { start: "2026-03-02", end: "2026-03-08", focus: 2, games: 150 },
    { start: "2026-02-23", end: "2026-03-01", focus: 0, games: 50 },
    { start: "2026-02-16", end: "2026-02-22", focus: 0, games: 0 },
  ]);
});

it("CSV экранирует кавычки, переносы и формулы", () => {
  expect(toCsv(["a", "b"], [['Он сказал: "да", и ушёл', "=1+1"], [null, -5], ["x\ny", true]])).toBe(
    '﻿a,b\r\n"Он сказал: ""да"", и ушёл",\'=1+1\r\n,-5\r\n"x\ny",true\r\n',
  );
});
