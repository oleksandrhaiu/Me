import { describe, expect, it } from "vitest";
import { pickedRange, toggleStyle } from "@/components/today/note-pick";

const rows = ["a", "b", "c"].map((id) => ({ id }));

describe("выделение строк заметки", () => {
  it("работает в обе стороны и забывает удалённые строки", () => {
    expect(pickedRange(rows, { anchor: "a", head: "c" })).toEqual({ from: 0, to: 2 });
    expect(pickedRange(rows, { anchor: "c", head: "b" })).toEqual({ from: 1, to: 2 });
    expect(pickedRange(rows, { anchor: "a", head: "x" })).toBeNull();
    expect(pickedRange(rows, null)).toBeNull();
  });

  it("жирный ставится всем, а повторно снимается", () => {
    expect(toggleStyle(["молоко", "**хлеб**"], "bold")).toEqual(["**молоко**", "**хлеб**"]);
    expect(toggleStyle(["**молоко**", "**хлеб**"], "bold")).toEqual(["молоко", "хлеб"]);
  });
});
