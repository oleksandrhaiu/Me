import { describe, expect, it } from "vitest";
import { isAppleMobile } from "@/lib/rules/install";

describe("установка на iPhone", () => {
  it("узнаёт iPhone и iPad, но не Mac и Android", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari/605.1.15";
    expect(isAppleMobile("Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)", 5)).toBe(true);
    expect(isAppleMobile(mac, 5)).toBe(true);
    expect(isAppleMobile(mac, 0)).toBe(false);
    expect(isAppleMobile("Mozilla/5.0 (Linux; Android 16; Pixel 9)", 5)).toBe(false);
  });
});
