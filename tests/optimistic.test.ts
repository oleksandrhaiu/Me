import { expect, it } from "vitest";
import { withHabit, withKeptTask, withTask, withoutHabit, withoutTask } from "@/lib/rules/optimistic";
import type { TodayState } from "@/lib/today/types";

const STATE = {
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0 },
  tasks: { items: [{ id: "a", title: "А", done: false, needsDecision: true, keepReason: null }] },
  habits: [{ id: "h", name: "Вода", done: true, streak: 3, best: 7 }],
} as unknown as TodayState;

it("действия видны до ответа сервера, но шлюз не меняют", () => {
  const next = [withTask("b", "Б", "hard", "Разобью"), withKeptTask("a", "Жду"), withHabit("i", "Чтение")].reduce(
    (state, guess) => guess(state),
    STATE,
  );
  expect(next.tasks.items).toMatchObject([
    { id: "a", keepReason: "Жду", needsDecision: false },
    { id: "b", title: "Б", isImportant: true, done: false },
  ]);
  expect(next.habits.map((habit) => habit.id)).toEqual(["h", "i"]);
  expect(next.gate).toBe(STATE.gate);

  expect(withoutTask("a")(next).tasks.items.map((task) => task.id)).toEqual(["b"]);
  expect(withoutHabit("h")(next).habits.map((habit) => habit.id)).toEqual(["i"]);
});
