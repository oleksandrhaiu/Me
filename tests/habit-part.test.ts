import { describe, expect, it } from "vitest";
import { habitTint } from "@/components/habits/habit-look";
import { byPart, isPart } from "@/lib/rules/habit-part";
import { isListColor } from "@/lib/rules/list-color";

describe("время дня", () => {
  it("делит список на утро, день, вечер и остальное, порядок внутри прежний", () => {
    const habits = [
      { id: "a", part: "evening" as const },
      { id: "b" },
      { id: "c", part: "morning" as const },
      { id: "d", part: "evening" as const },
      { id: "e", part: null },
    ];
    expect(byPart(habits).map(({ part, habits }) => [part, habits.map(({ id }) => id)])).toEqual([
      ["morning", ["c"]],
      ["evening", ["a", "d"]],
      [null, ["b", "e"]],
    ]);
  });

  it("не выбрано ни у одной — одна группа без времени", () => {
    const plain = [
      { id: "a", part: null },
      { id: "b", part: null },
    ];
    expect(byPart(plain)).toEqual([
      { part: null, habits: plain },
    ]);
    expect(byPart([])).toEqual([]);
  });

  it("чужое время и чужой цвет не проходят", () => {
    expect(isPart("morning")).toBe(true);
    for (const bad of ["night", "", null, 1]) expect(isPart(bad)).toBe(false);
    expect(isListColor("#ff0000")).toBe(false);
  });
});

it("свой цвет меняет только «сделано», без него остаётся цвет темы", () => {
  expect(habitTint(null)).toBeUndefined();
  expect(Object.keys(habitTint("teal")!)).toEqual(["--color-done"]);
});
