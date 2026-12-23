import { expect, it } from "vitest";
import { EMOJI_GROUPS } from "@/components/habits/emoji-list";
import { isEmoji, lastEmoji, takeEmoji, withEmoji } from "@/lib/rules/emoji";

it("смайлик — ровно один, составной тоже", () => {
  for (const one of ["💧", "❤️", "🏋🏽‍♀️", "👨‍👩‍👧‍👦", "🇺🇦", "1️⃣"]) expect(isEmoji(one)).toBe(true);
  for (const bad of ["", "а", "7", "💧💧", "💧 ", " ", null, 5]) expect(isEmoji(bad)).toBe(false);
});

it("из набранного берётся последний смайлик", () => {
  expect(lastEmoji("💧🏃")).toBe("🏃");
  expect(lastEmoji("бег 🏃 утром")).toBe("🏃");
  expect(lastEmoji("бег")).toBeNull();
});

it("в наборе все смайлики настоящие и без повторов", () => {
  const all = EMOJI_GROUPS.flatMap(({ items }) => items);
  expect(all.filter((item) => !isEmoji(item))).toEqual([]);
  expect(new Set(all).size).toBe(all.length);
});

it("название со смайликом", () => {
  expect(withEmoji({ name: "Вода", emoji: "💧" })).toBe("💧 Вода");
  expect(withEmoji({ name: "Вода", emoji: null })).toBe("Вода");
});

it("смайлик из названия переезжает на своё место", () => {
  expect(takeEmoji("🗽 Режим сна")).toEqual({ name: "Режим сна", emoji: "🗽" });
  expect(takeEmoji("бег 🏃 утром")).toEqual({ name: "бег утром", emoji: "🏃" });
  expect(takeEmoji("вода 💧🏋🏽‍♀️")).toEqual({ name: "вода ", emoji: "🏋🏽‍♀️" });
  expect(takeEmoji("🏃")).toEqual({ name: "", emoji: "🏃" });
});

it("без смайлика название не меняется: буквы, цифры и значки остаются", () => {
  for (const name of ["Вода", "7 минут ", "  Бег", "Nike™ 5 км", "C# и *"]) {
    expect(takeEmoji(name)).toEqual({ name, emoji: null });
  }
});
