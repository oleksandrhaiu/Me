import { expect, it } from "vitest";
import { readMinutes, recordStart, trimSeconds } from "@/lib/rules/focus-record";

const DAY = {
  dayDate: "2026-03-04",
  closeTime: "04:00:00",
  timeZone: "Europe/Kyiv",
  now: new Date("2026-03-04T13:00:00Z"),
};

it("запись начинается сегодня по часам человека", () => {
  expect(recordStart("10:00", 25, DAY).toISOString()).toBe("2026-03-04T08:00:00.000Z");
  expect(recordStart("14:35", 25, DAY).toISOString()).toBe("2026-03-04T12:35:00.000Z");
});

it("время после полуночи относится к концу того же дня", () => {
  const now = new Date("2026-03-04T23:30:00Z");
  expect(recordStart("00:30", 25, { ...DAY, now }).toISOString()).toBe("2026-03-04T22:30:00.000Z");
});

it("будущее записать нельзя", () => {
  expect(() => recordStart("14:50", 25, DAY)).toThrow(/ещё не прошло/);
  expect(() => recordStart("02:00", 25, DAY)).toThrow(/ещё не прошло/);
  expect(() => recordStart("25:00", 25, DAY)).toThrow(/начала/);
});

it("время таймера можно только уменьшить", () => {
  expect(trimSeconds(1530, 25)).toBe(1530);
  expect(trimSeconds(1530, 20)).toBe(1200);
  expect(() => trimSeconds(1530, 26)).toThrow(/уменьшить/);
});

it("длительность в разумных пределах", () => {
  expect(readMinutes(180)).toBe(180);
  for (const value of [0, 181, 1.5, "25", null]) expect(() => readMinutes(value)).toThrow();
});
