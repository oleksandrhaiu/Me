import { describe, expect, it } from "vitest";
import { clampCrop, cropArea, MAX_ZOOM, START_CROP, zoomCrop } from "@/lib/rules/crop";

const wide = { width: 2000, height: 1000 };

describe("кадр аватарки", () => {
  it("сначала — квадрат по центру", () => {
    expect(cropArea(START_CROP, wide)).toEqual({ x: 500, y: 0, width: 1000, height: 1000 });
  });

  it("за край картинки не выйти", () => {
    const crop = clampCrop({ zoom: 1, x: 9, y: 9 }, wide);
    expect(crop).toEqual({ zoom: 1, x: 0.5, y: 0 });
    expect(cropArea(crop, wide)).toEqual({ x: 0, y: 0, width: 1000, height: 1000 });
    expect(clampCrop({ zoom: 99, x: 0, y: 0 }, wide).zoom).toBe(MAX_ZOOM);
  });

  it("точка под пальцем остаётся на месте", () => {
    const at = { x: 0.25, y: -0.25 };
    const under = (crop: typeof START_CROP) => {
      const { x, y, width } = cropArea(crop, wide);
      return [x + (at.x + 0.5) * width, y + (at.y + 0.5) * width];
    };
    const near = zoomCrop(START_CROP, wide, 2, at);
    expect(near.zoom).toBe(2);
    expect(under(near)).toEqual(under(START_CROP));
    // Отдалили обратно — снова весь квадрат, без пустых краёв.
    expect(zoomCrop(near, wide, 1, at).y).toBe(0);
  });
});
