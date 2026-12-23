import { describe, expect, it } from "vitest";
import { toastPlace } from "@/lib/rules/toast-place";

const run = () => {};

describe("место сообщения на телефоне", () => {
  it("важное — сверху, даже если речь о задаче", () => {
    expect(toastPlace({ tone: "error", taskId: "a" })).toBe("top");
    expect(toastPlace({ notice: true })).toBe("top");
  });
  it("с кнопкой — под пальцем", () => {
    expect(toastPlace({ undo: run, taskId: "a" })).toBe("thumb");
    expect(toastPlace({ open: run })).toBe("thumb");
  });
  it("мелочь — у самой задачи, а если её не видно, под пальцем", () => {
    expect(toastPlace({ taskId: "a" })).toBe("inline");
    expect(toastPlace({})).toBe("thumb");
  });
});
