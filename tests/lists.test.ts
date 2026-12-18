import { describe, expect, it } from "vitest";
import { tasksOf } from "@/components/today/lists";
import type { TodayTask } from "@/lib/today/types";

const today = "2026-03-04";
const task = (id: string, extra: Partial<TodayTask> = {}): TodayTask => ({
  id,
  title: id,
  day: today,
  priority: 0,
  difficulty: "medium",
  plan: null,
  felt: null,
  focusMinutes: 0,
  done: false,
  note: null,
  carryCount: 0,
  keepReason: null,
  needsDecision: false,
  archived: false,
  pinned: false,
  tags: [],
  listId: null,
  parentId: null,
  nodeId: null,
  ...extra,
});

const ids = (list: Parameters<typeof tasksOf>[0], all: TodayTask[]) =>
  tasksOf(list, all, today).map(({ id }) => id);

describe("сделанное в разделах", () => {
  const all = [
    task("inbox-today", { done: true, doneFrom: null }),
    task("inbox-old", { day: "2026-03-01", done: true, doneFrom: null }),
    task("today", { done: true, doneFrom: today }),
    task("today-old", { day: "2026-03-01", done: true, doneFrom: "2026-03-01" }),
    task("later", { done: true, doneFrom: "2026-03-10" }),
    task("sub-old", { day: "2026-03-01", done: true, doneFrom: null, parentId: "x" }),
  ];

  it("остаётся в своём разделе", () => {
    expect(ids("inbox", all)).toEqual(["inbox-today", "inbox-old"]);
    expect(ids("today", all)).toEqual(["today"]);
    expect(ids("upcoming", all)).toEqual(["later"]);
  });

  it("во «Всех» — всё, кроме старых подзадач", () => {
    expect(ids("all", all).toSorted()).toEqual([
      "inbox-old",
      "inbox-today",
      "later",
      "today",
      "today-old",
    ]);
  });
});
