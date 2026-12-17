import { describe, expect, it } from "vitest";
import { doneLast, nest } from "@/components/today/lists";
import type { TodayTask } from "@/lib/today/types";

const task = (id: string, done = false, parentId: string | null = null) =>
  ({ id, done, parentId, day: "2026-12-17" }) as TodayTask;
const rows = (tasks: TodayTask[]) =>
  nest(doneLast(tasks), false).map(({ task, nested }) => (nested ? `-${task.id}` : task.id));

describe("сделанное на сегодня", () => {
  it("уходит вниз списка", () => {
    expect(rows([task("a", true), task("b"), task("c")])).toEqual(["b", "c", "a"]);
  });

  it("подзадача остаётся у своего дела, но ниже открытых", () => {
    expect(rows([task("a"), task("a1", true, "a"), task("a2", false, "a"), task("b")])).toEqual([
      "a",
      "-a2",
      "-a1",
      "b",
    ]);
  });

  it("открытая подзадача не уходит вниз за сделанным главным делом", () => {
    expect(
      rows([task("a", true), task("a1", false, "a"), task("a2", true, "a"), task("b")]),
    ).toEqual(["a1", "b", "a", "-a2"]);
  });
});
