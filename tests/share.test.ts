import { expect, it } from "vitest";
import { share } from "@/lib/rules/share";

const task = (id: string, done = false) => ({ id, done, tags: ["a"] });

it("сохраняет неизменившиеся объекты, чтобы их не перерисовывать", () => {
  const prev = { time: 1, tasks: [task("a"), task("b")], sleep: { ok: true } };
  const next = { time: 2, tasks: [task("new"), task("a", true), task("b")], sleep: { ok: true } };
  const result = share(prev, next);
  expect(result).toEqual(next);
  expect(result.sleep).toBe(prev.sleep);
  expect(result.tasks[2]).toBe(prev.tasks[1]);
  expect(result.tasks[1]).not.toBe(prev.tasks[0]);
  expect(result.tasks[1].tags).toBe(prev.tasks[0].tags);
});

it("одинаковый ответ возвращает прежний объект", () => {
  const prev = { tasks: [task("a")], none: null };
  expect(share(prev, structuredClone(prev))).toBe(prev);
});

it("замечает удаление, смену порядка и null", () => {
  const prev = { list: [task("a"), task("b")], session: { id: "s" } as { id: string } | null };
  expect(share(prev, { list: [task("b")], session: null })).toEqual({
    list: [task("b")],
    session: null,
  });
  expect(share(prev.list, [task("b"), task("a")]).map((item) => item.id)).toEqual(["b", "a"]);
  expect(share({ a: 1, b: 2 } as object, { a: 1 })).toEqual({ a: 1 });
});
