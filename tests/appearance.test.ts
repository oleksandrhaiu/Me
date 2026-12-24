import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  pairOf,
  readableAccent,
  themeCss,
  THEMES,
  themesOf,
  themeVars,
} from "@/lib/rules/appearance";
import { readColors, ROLES } from "@/lib/rules/palette";
import { CAP_CELL_PX, isWinter, refill, sweep } from "@/lib/rules/snow";
import { DEFAULT_PREFS, prefsOf, readPrefs } from "@/lib/rules/prefs";

const lightness = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one: string, other: string) => {
  const [low, high] = [lightness(one), lightness(other)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
};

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
    expect(readableAccent("blue")).toBe(THEMES[0].accent);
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

describe("цвета ролей", () => {
  it("принимают только известные роли и #rrggbb", () => {
    expect(readPrefs({ palette: "calm", colors: { done: "#5B95DD" } })).toEqual({
      palette: "calm",
      colors: { done: "#5b95dd" },
    });
    expect(readPrefs({ colors: {} })).toEqual({ colors: {} });
    expect(() => readPrefs({ palette: "neon" })).toThrow();
    expect(() => readPrefs({ colors: { done: "red" } })).toThrow();
    expect(() => readPrefs({ colors: { nope: "#5b95dd" } })).toThrow();
    expect(() => readPrefs({ colors: "red" })).toThrow();
  });

  it("из базы берётся только понятное", () => {
    expect(readColors({ done: "#5b95dd", high: "url(x)", nope: "#000000" })).toEqual({
      done: "#5b95dd",
    });
    expect(readColors(null)).toEqual({});
  });

  it("у каждой роли есть цвет во всех наборах", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    const calm = css.slice(css.indexOf('data-palette="calm"'), css.indexOf('data-palette="theme"'));
    for (const role of ROLES) {
      expect(css.slice(0, css.indexOf("--radius-card"))).toContain(`--color-${role}: `);
      expect(calm).toContain(`--color-${role}: `);
    }
  });
});

describe("темы", () => {
  it("ключ каждой темы примет база", () => {
    for (const { key } of THEMES) expect(key).toMatch(/^[a-z][a-z0-9-]{1,23}$/);
    expect(new Set(THEMES.map(({ key }) => key)).size).toBe(THEMES.length);
  });

  it("акцент читается на фоне, а текст цвета фона — на акценте", () => {
    for (const { key, accent, background } of THEMES) {
      expect(contrast(accent, background), key).toBeGreaterThan(4.5);
    }
  });

  it("тихий текст читается на фоне, в меню и на листах", () => {
    for (const theme of THEMES) {
      const vars = themeVars(theme);
      for (const place of ["--color-background", "--color-rail", "--color-pane"]) {
        expect(contrast(vars["--color-muted"], vars[place]), theme.key).toBeGreaterThan(4.5);
      }
    }
  });

  it("у светлой темы есть тёмная пара и обратно", () => {
    for (const { key } of themesOf("light")) {
      const dark = pairOf(key, "dark");
      expect(dark).toBe(key.replace("-light", ""));
      expect(pairOf(dark, "light")).toBe(key);
    }
    expect(pairOf("silent-hill", "light")).toBe("gloria-light");
    expect(pairOf("ocean", "dark")).toBe("ocean");
  });

  it("цвета основной темы стоят и в globals.css", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(THEMES[0].key).toBe(DEFAULT_PREFS.theme);
    for (const [name, value] of Object.entries(themeVars(THEMES[0]))) {
      expect(css).toContain(`  ${name}: ${value};`);
    }
  });

  it("стили темы собираются из одной записи", () => {
    const css = themeCss(THEMES.find(({ key }) => key === "ocean")!);
    expect(css).toContain('html[data-theme="ocean"]{--color-primary:#5b9dff');
    expect(css).toContain("--color-raised:#212b38");
  });
});

it("снег идёт только зимой", () => {
  expect(["2026-12-01", "2027-01-15", "2027-02-28"].every(isWinter)).toBe(true);
  expect(["2026-11-30", "2027-03-01", "2027-07-01"].some(isWinter)).toBe(false);
});

it("снег счищается под курсором и нарастает снова", () => {
  const cells = Array<number>(100).fill(1);
  expect(sweep(cells, 30 * CAP_CELL_PX, 50 * CAP_CELL_PX)).toBeGreaterThan(20);
  expect(cells.slice(30, 50).every((rest) => rest === 0)).toBe(true);
  expect([cells[0], cells[99]]).toEqual([1, 1]);
  // Второй раз по тому же месту счищать нечего.
  expect(sweep(cells, 50 * CAP_CELL_PX, 30 * CAP_CELL_PX)).toBe(0);
  expect(refill(cells, 0.5)).toBe(false);
  expect(refill(cells, 0.5)).toBe(true);
});
