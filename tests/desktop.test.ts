import { describe, expect, it } from "vitest";
import { isOlder, needsUpdate } from "@/lib/rules/desktop";

describe("обновление приложения", () => {
  it("сравнивает версии по числам, а не по буквам", () => {
    expect(isOlder("0.3.1", "0.3.2")).toBe(true);
    expect(isOlder("0.9.0", "0.10.0")).toBe(true);
    expect(isOlder("v1.0.0", "0.10.0")).toBe(false);
    expect(isOlder("0.3.2", "0.3.2")).toBe(false);
  });

  it("молчащее приложение старше 0.3.2, но пока новее нет — его не трогаем", () => {
    expect(needsUpdate(null, "0.3.1")).toBe(false);
    expect(needsUpdate(null, "0.3.2")).toBe(true);
    expect(needsUpdate("0.3.2", "0.3.2")).toBe(false);
    expect(needsUpdate("0.3.2", "0.4.0")).toBe(true);
  });
});
