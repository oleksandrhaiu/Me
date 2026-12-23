import { describe, expect, it } from "vitest";
import { draftOf, readDraft } from "@/components/habits/habit-goal";
import { amountOf, isAmount, isGoal, marked, tapAmount, tapBody } from "@/lib/rules/habit-goal";
import { applyMarks, toMark, withMark, type Mark } from "@/lib/rules/offline";
import type { TodayState } from "@/lib/today/types";

const water = {
  goal: 8,
  unit: "стаканов",
  step: 3,
  done: false,
  amount: 0,
  streak: 4,
  weekdays: null,
  past: [],
};
const day = "2026-03-04";

describe("цель числом", () => {
  it("нажатие прибавляет шаг до цели, а у набранной снимает последний", () => {
    expect(tapAmount(water)).toBe(3);
    expect(tapAmount({ ...water, amount: 6 })).toBe(8);
    expect(tapAmount({ ...water, amount: 8, done: true })).toBe(5);
    expect(tapBody(water)).toEqual({ amount: 3 });
    expect(tapBody({ done: false })).toEqual({ done: true });
  });

  it("день засчитан, только когда набрана вся цель", () => {
    expect(marked(water, { amount: 7 }, day)).toMatchObject({ amount: 7, done: false, streak: 4 });
    const full = marked(water, { amount: 9 }, day);
    expect(full).toMatchObject({ amount: 9, done: true, streak: 5 });
    expect(marked(full, { amount: 10 }, day).streak).toBe(5);
    expect(marked(full, { amount: 2 }, day)).toMatchObject({ done: false, streak: 4 });
  });

  it("отметка целиком — это вся цель, а у обычной привычки чисел нет", () => {
    expect(marked(water, { done: true }, day)).toMatchObject({ amount: 8, done: true, streak: 5 });
    const plain = { done: false, streak: 0, weekdays: null, past: [] };
    expect(marked(plain, { done: true }, day)).toEqual({ ...plain, done: true, streak: 1 });
    expect(amountOf({ goal: 8, done: true })).toBe(8);
  });

  it("цель и набранное — целые числа", () => {
    for (const bad of [0, -1, 1.5, "8", null, 100_001]) expect(isGoal(bad)).toBe(false);
    expect(isAmount(0)).toBe(true);
    expect(isAmount(-1)).toBe(false);
  });

  it("форма не пускает пустое число и шаг больше цели", () => {
    const draft = { on: true, goal: "20", unit: " страниц ", step: "5" };
    expect(readDraft(draft)).toEqual({ goal: 20, unit: "страниц", step: 5 });
    expect(readDraft({ ...draft, goal: "" })).toBeUndefined();
    expect(readDraft({ ...draft, step: "21" })).toBeUndefined();
    expect(readDraft(draftOf())).toEqual({ goal: null, unit: null, step: 1 });
  });
});

describe("набор без сети", () => {
  const tap = (amount: number) =>
    toMark("POST", "/api/habits/h/check", { amount }, day, new Date("2026-03-04T10:00:00Z"))!;

  it("виден сразу", () => {
    const state = {
      dayDate: day,
      tasks: [],
      habits: [{ id: "h", ...water }],
    } as unknown as TodayState;
    expect(applyMarks(state, [tap(3), tap(6)]).habits[0]).toMatchObject({ amount: 6, done: false });
    expect(applyMarks(state, [tap(3), tap(8)]).habits[0]).toMatchObject({ done: true, streak: 5 });
  });

  it("быстрые нажатия не копятся, но первую отметку, уже в пути, не трогаем", () => {
    const queue = [3, 4, 5, 6].map(tap).reduce<Mark[]>(withMark, []);
    expect(queue.map(({ body }) => body.amount)).toEqual([3, 6]);
    const check = toMark("POST", "/api/habits/x/check", { done: true }, day, new Date())!;
    expect([check, tap(7)].reduce(withMark, queue)).toHaveLength(4);
  });
});
