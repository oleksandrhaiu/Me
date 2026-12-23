import { describe, expect, it } from "vitest";
import { verdictOf } from "@/lib/rules/review";
import { matchScore, search } from "@/lib/rules/search";
import { readSidebar } from "@/lib/rules/sidebar";

const still = { x: 0, y: 0 };

describe("поиск", () => {
  it("регистр и ё не важны, нужны все слова", () => {
    expect(matchScore("Отчёт по курсовой", "отчет")).toBe(3);
    expect(matchScore("Отчёт по курсовой", "КУРС")).toBe(2);
    expect(matchScore("Отчёт по курсовой", "курс отч")).toBe(2);
    expect(matchScore("Отчёт по курсовой", "совой")).toBe(1);
    expect(matchScore("Отчёт по курсовой", "курс магазин")).toBe(0);
    expect(matchScore("Отчёт", "  ")).toBe(0);
  });

  it("лучшее сверху", () => {
    expect(search(["Купить хлеб", "Хлеб", "Молоко"], "хлеб", (text) => text)).toEqual([
      "Хлеб",
      "Купить хлеб",
    ]);
  });
});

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
