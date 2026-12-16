import { describe, expect, it } from "vitest";
import { applyMarks, toMark } from "@/lib/rules/offline";
import type { TodayState } from "@/lib/today/types";

const NOW = new Date("2026-03-04T10:00:00Z");
const DAY = "2026-03-04";
const mark = (method: string, path: string, body: unknown, day = DAY) =>
  toMark(method, path, body, day, NOW);

const STATE = {
  dayDate: DAY,
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0 },
  tasks: [{ id: "t", title: "Задача", done: false, note: null, day: null }],
  habits: [{ id: "h", name: "Вода", done: false, streak: 4, best: 6 }],
} as unknown as TodayState;

describe("офлайн-отметки", () => {
  it("принимают только галочки, заметки и привычки", () => {
    expect(mark("PATCH", "/api/tasks/t", { done: true })?.body).toEqual({
      done: true,
      dayDate: DAY,
      clientAt: NOW.toISOString(),
    });
    expect(mark("POST", "/api/habits/h/check", { done: true })).not.toBeNull();
    expect(mark("POST", "/api/sleep/bed", undefined)).toBeNull();
    expect(mark("POST", "/api/session/start", undefined)).toBeNull();
    expect(mark("POST", "/api/tasks", { title: "Новая" })).toBeNull();
    expect(mark("DELETE", "/api/tasks/t", undefined)).toBeNull();
    expect(mark("PATCH", "/api/tasks/t", { keepReason: "Жду" })).toBeNull();
  });

  it("видны сразу, но шлюз не открывают", () => {
    const marks = [
      mark("PATCH", "/api/tasks/t", { done: true, note: "Готово" })!,
      mark("POST", "/api/habits/h/check", { done: true })!,
    ];
    const next = applyMarks(STATE, marks);
    expect(next.tasks[0]).toMatchObject({ done: true, day: DAY, note: "Готово" });
    expect(next.habits[0]).toMatchObject({ done: true, streak: 5 });
    expect(next.gate).toEqual(STATE.gate);
  });

  it("применяются по порядку", () => {
    const check = (done: boolean) => mark("POST", "/api/habits/h/check", { done })!;
    expect(applyMarks(STATE, [check(true), check(false)]).habits[0]).toEqual(STATE.habits[0]);
  });

  it("отметки другого дня не накладываются", () => {
    const old = mark("PATCH", "/api/tasks/t", { done: true }, "2026-03-03")!;
    expect(applyMarks(STATE, [old])).toEqual(STATE);
  });
});
