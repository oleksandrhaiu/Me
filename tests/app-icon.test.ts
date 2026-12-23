import { describe, expect, it } from "vitest";
import { desktopIconSvg, iconHref, iconSvg, toHex, toLch } from "@/lib/rules/app-icon";
import { findTheme, THEMES } from "@/lib/rules/appearance";

describe("иконка в цвет темы", () => {
  it("цвет переводится туда и обратно без потерь", () => {
    for (const { accent } of THEMES) expect(toHex(toLch(accent))).toBe(accent);
  });

  it("подложка — фон темы, а у разных тем разные круги и адреса", () => {
    for (const { key, background } of THEMES) {
      expect(iconSvg(key, null)).toContain(`fill="${background}"`);
      expect(iconSvg(key, null)).not.toContain("NaN");
    }
    expect(new Set(THEMES.map(({ key }) => iconSvg(key, null))).size).toBe(THEMES.length);
    expect(new Set(THEMES.map(({ key }) => iconHref(key))).size).toBe(THEMES.length);
  });

  it("на Mac у иконки плитка с фоном темы, в Windows — только сам знак", () => {
    for (const { key, background } of THEMES) {
      expect(desktopIconSvg(key, null, false)).toContain(`fill="${background}"`);
      expect(desktopIconSvg(key, null, true)).not.toContain("<rect");
    }
  });

  it("свой цвет важнее цвета темы", () => {
    expect(iconSvg("gloria", findTheme("rose").accent)).not.toBe(iconSvg("gloria", null));
    expect(iconHref("gloria", "#ff0000")).toBe("/api/icon?theme=gloria&accent=ff0000");
  });
});
