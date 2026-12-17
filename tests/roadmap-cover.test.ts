import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coverOf } from "@/lib/rules/roadmap-cover";

describe("фон карточки карты", () => {
  it.each([
    ["Фронтенд", "frontend"],
    ["Бэкенд", "backend"],
    ["фаст апи", "backend"],
    ["AI Agents", "ai"],
    ["JavaScript", "code"],
    ["PostgreSQL", "hardware"],
    ["UX Design", "design"],
    ["Гитара", "music"],
    ["Бег", "sport"],
    ["Английский", "any"],
    ["123", "any"],
  ])("%s → %s", (title, theme) => {
    expect(coverOf(title)).toBe(`/maps/${theme}.webp`);
    expect(existsSync(`public${coverOf(title)}`)).toBe(true);
  });
});
