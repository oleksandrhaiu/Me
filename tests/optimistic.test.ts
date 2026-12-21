import { expect, it } from "vitest";
import {
  withHabit,
  withTask,
  withTaskPatch,
  withoutHabit,
  withoutTask,
} from "@/lib/rules/optimistic";
import type { TodayState } from "@/lib/today/types";

const STATE = {
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0 },
  tasks: [{ id: "a", title: "А", done: false, priority: 0 }],
  habits: [{ id: "h", name: "Вода", done: true, streak: 3, best: 7 }],
} as unknown as TodayState;

it("действия видны до ответа сервера, но игры не открывают", () => {
  const next = [
    withTask({ id: "b", title: "Б", difficulty: "hard", priority: 2, day: null }),
    withTaskPatch("a", { priority: 3 }),
    withHabit("i", "Чтение"),
  ].reduce((state, guess) => guess(state), STATE);
  expect(next.tasks).toMatchObject([
    { id: "a", priority: 3 },
    { id: "b", title: "Б", done: false },
  ]);
  expect(next.habits.map((habit) => habit.id)).toEqual(["h", "i"]);
  expect(next.gate).toBe(STATE.gate);

  expect(withoutTask("a")(next).tasks.map((task) => task.id)).toEqual(["b"]);
  expect(withoutHabit("h")(next).habits.map((habit) => habit.id)).toEqual(["i"]);
});

it("дата, поставленная руками, снимает «перенесено со вчера»", () => {
  const state = {
    ...STATE,
    tasks: [
      {
        id: "a",
        title: "А",
        done: false,
        priority: 0,
        day: "2026-03-04",
        carriedFrom: "2026-03-03",
      },
    ],
  } as unknown as TodayState;
  expect(withTaskPatch("a", { day: "2026-03-04" })(state).tasks[0].carriedFrom).toBeNull();
  expect(withTaskPatch("a", { priority: 3 })(state).tasks[0].carriedFrom).toBe("2026-03-03");
});
