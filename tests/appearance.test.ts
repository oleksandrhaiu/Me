import { describe, expect, it } from "vitest";
import { readableAccent } from "@/lib/rules/appearance";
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
    expect(() => readPrefs({ theme: "neon" })).toThrow();
    expect(() => readPrefs({ accent: "red" })).toThrow();
  });

  it("falls back to defaults for unknown stored values", () => {
    const prefs = prefsOf({
      points_mode: "points",
      ask_points: false,
      habits_in_today: true,
      mobile_tabs: [],
      look: "loud",
      theme: "neon",
      accent: "nope",
    });
    expect([prefs.look, prefs.theme, prefs.accent]).toEqual([
      DEFAULT_PREFS.look,
      DEFAULT_PREFS.theme,
      null,
    ]);
  });
});
