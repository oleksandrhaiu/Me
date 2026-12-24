import { describe, expect, it } from "vitest";
import { verdictOf } from "@/lib/rules/review";
import { readSidebar } from "@/lib/rules/sidebar";

const still = { x: 0, y: 0 };

describe("разбор просроченного", () => {
  it("вправо — сегодня, влево — завтра, вниз — корзина", () => {
    expect(verdictOf({ x: 140, y: 20 }, still)).toBe("today");
    expect(verdictOf({ x: -140, y: 20 }, still)).toBe("tomorrow");
    expect(verdictOf({ x: 20, y: 140 }, still)).toBe("trash");
  });

  it("не дотянул или вёл вверх — карточка вернулась, быстрый смах засчитан", () => {
    expect(verdictOf({ x: 60, y: 0 }, still)).toBeNull();
    expect(verdictOf({ x: 0, y: -200 }, still)).toBeNull();
    expect(verdictOf({ x: 60, y: 0 }, { x: 900, y: 0 })).toBe("today");
    expect(verdictOf({ x: 60, y: 0 }, { x: -900, y: 0 })).toBeNull();
  });

  it("выключенное остаётся в настройках вкладок", () => {
    const show = { "extra:review": "never", "extra:other": "never" };
    expect(readSidebar({ show }).show).toEqual({ "extra:review": "never" });
  });
});
