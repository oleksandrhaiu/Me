import { describe, expect, it } from "vitest";
import { neighbour, sectionLine, sideOf } from "@/lib/rules/sections";
import { closesSheet, swipeAxis, swipeOffset, swipeStage, turnsPage } from "@/lib/rules/swipe";

describe("свайпы", () => {
  it("отличает нажатие, прокрутку и движение вбок", () => {
    expect(swipeAxis(4, 3)).toBeNull();
    expect(swipeAxis(20, 4)).toBe("x");
    expect(swipeAxis(-20, 4)).toBe("x");
    expect(swipeAxis(12, 12)).toBe("y");
    expect(swipeAxis(3, 20)).toBe("y");
  });

  it("недотянутая строка ничего не делает, дальнее действие — только если оно есть", () => {
    expect(swipeStage(60, 360, 2)).toBe(-1);
    expect(swipeStage(90, 360, 2)).toBe(0);
    expect(swipeStage(220, 360, 2)).toBe(1);
    expect(swipeStage(220, 360, 1)).toBe(0);
    expect(swipeStage(220, 360, 0)).toBe(-1);
  });

  it("без действия строка почти стоит", () => {
    expect(swipeOffset(80, true)).toBe(80);
    expect(swipeOffset(80, false)).toBe(10);
  });

  it("лист закрывает треть высоты или быстрый смах, но не дрожание", () => {
    expect(closesSheet(250, 600, 0)).toBe(true);
    expect(closesSheet(60, 600, 0.9)).toBe(true);
    expect(closesSheet(60, 600, 0.1)).toBe(false);
    expect(closesSheet(10, 600, 2)).toBe(false);
  });

  it("раздел листает четверть экрана или быстрый смах в ту же сторону", () => {
    expect(turnsPage(-120, 390, 0)).toBe(true);
    expect(turnsPage(-60, 390, -0.6)).toBe(true);
    expect(turnsPage(-60, 390, 0.6)).toBe(false);
    expect(turnsPage(-60, 390, 0)).toBe(false);
    expect(turnsPage(10, 390, 2)).toBe(false);
  });

  it("сначала разделы из нижнего меню, за ними остальные", () => {
    const line = sectionLine(
      ["tasks", "focus", "games", "sleep", "habits", "me"],
      ["habits", "tasks", "sleep"],
    );
    expect(line).toEqual([
      "/",
      "/sleep",
      "/habits",
      "/focus",
      "/games",
      "/me",
      "/progress",
      "/people",
      "/settings",
    ]);
    expect(
      sectionLine(
        ["tasks", "focus", "me", "progress", "people", "settings"],
        ["tasks", "me", "people"],
      ),
    ).toEqual(["/", "/me", "/progress", "/settings", "/people", "/focus"]);
    expect(neighbour(line, "/", 1)).toBe("/sleep");
    expect(neighbour(line, "/", -1)).toBeNull();
    expect(neighbour(line, "/settings", 1)).toBeNull();
    expect(neighbour(line, "/settings/general", 1)).toBeNull();
    expect(sideOf(line, "/", "/habits")).toBe(1);
    expect(sideOf(line, "/habits", "/")).toBe(-1);
    expect(sideOf(line, "/", "/done")).toBe(0);
  });
});
