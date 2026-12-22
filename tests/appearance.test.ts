import { describe, expect, it } from "vitest";
import { isWinter } from "@/lib/rules/ambient";
import { readableAccent, themeCss, THEMES } from "@/lib/rules/appearance";
import { DEFAULT_PREFS, prefsOf, readPrefs } from "@/lib/rules/prefs";

describe("readableAccent", () => {
  it("keeps a light enough color as is", () => {
    expect(readableAccent("#9D6BFF")).toBe("#9d6bff");
  });

  it("lifts a dark color but keeps its hue", () => {
    expect(readableAccent("#000080")).toBe("#3d3dff");
    expect(readableAccent("#800000")).toBe("#ff3d3d");
    expect(readableAccent("#202020")).toBe("#9e9e9e");
  });

  it("falls back to the default accent on bad input", () => {
    expect(readableAccent("blue")).toBe("#9d6bff");
  });
});

describe("appearance in account prefs", () => {
  it("accepts a look, a theme and a custom accent", () => {
    expect(readPrefs({ look: "minimal", theme: "ocean", accent: "#FF7A59" })).toEqual({
      look: "minimal",
      theme: "ocean",
      accent: "#ff7a59",
    });
  });

  it("lifts a dark accent and clears it with null", () => {
    expect(readPrefs({ accent: "#000080" })).toEqual({ accent: "#3d3dff" });
    expect(readPrefs({ accent: null })).toEqual({ accent: null });
  });

  it("refuses unknown values", () => {
    expect(() => readPrefs({ look: "loud" })).toThrow();
    expect(() => readPrefs({ theme: "no such theme" })).toThrow();
    expect(() => readPrefs({ accent: "red" })).toThrow();
  });

  it("falls back to defaults for unknown stored values", () => {
    const prefs = prefsOf({
      points_mode: "points",
      ask_points: false,
      habits_in_today: true,
      mobile_tabs: [],
      look: "loud",
      theme: "no such theme",
      accent: "nope",
    });
    expect([prefs.look, prefs.theme, prefs.accent]).toEqual([
      DEFAULT_PREFS.look,
      DEFAULT_PREFS.theme,
      null,
    ]);
  });
});

describe("темы", () => {
  it("ключ каждой темы примет база", () => {
    for (const { key } of THEMES) expect(key).toMatch(/^[a-z][a-z0-9-]{1,23}$/);
    expect(new Set(THEMES.map(({ key }) => key)).size).toBe(THEMES.length);
  });

  it("акцент достаточно светлый: на нём лежит тёмный текст", () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((at) => {
        const part = parseInt(hex.slice(at, at + 2), 16) / 255;
        return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const { key, accent, background } of THEMES) {
      const contrast = (light(accent) + 0.05) / (light(background) + 0.05);
      expect(contrast, key).toBeGreaterThan(4.5);
    }
  });

  it("стили темы собираются из одной записи", () => {
    const css = themeCss(THEMES.find(({ key }) => key === "neon")!);
    expect(css).toContain('html[data-theme="neon"]{--color-primary:#f7e733');
    expect(css).toContain("--radius-card:4px");
  });
});

it("снег идёт только зимой", () => {
  expect(["2026-12-01", "2027-01-15", "2027-02-28"].every(isWinter)).toBe(true);
  expect(["2026-11-30", "2027-03-01", "2027-07-01"].some(isWinter)).toBe(false);
});
