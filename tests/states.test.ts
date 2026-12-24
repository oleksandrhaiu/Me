import { describe, expect, it } from "vitest";
import {
  gateStatuses,
  habitSamples,
  noticeSamples,
  taskSamples,
} from "@/components/states/samples";
import { DEFAULT_PREFS } from "@/lib/rules/prefs";
import { DEFAULT_NOTIFY, isWanted, NOTIFY_KINDS } from "@/lib/rules/notify-prefs";
import type { TodayState } from "@/lib/today/types";

const STATE = {
  serverTime: "2026-12-24T10:00:00Z",
  timeZone: "Europe/Kyiv",
  dayDate: "2026-12-24",
  closesAt: "2026-12-24T22:00:00Z",
  prefs: DEFAULT_PREFS,
  sleep: {
    status: "ok",
    bedtimeAt: null,
    wakeAt: null,
    restUntil: null,
    durationMinutes: null,
    goalMinutes: 480,
  },
  nextSleep: { kind: "bed", opensAt: "", closesAt: "", isOpen: false },
} as unknown as TodayState;

describe("страница состояний", () => {
  it("показывает каждый вид уведомлений: новый без примера не пройдёт", () => {
    const kinds = noticeSamples(STATE).map(({ notice }) => notice.kind);
    for (const key of NOTIFY_KINDS) {
      const without = { ...DEFAULT_NOTIFY, [key]: false };
      expect(
        kinds.filter((kind) => !isWanted(kind, without)),
        key,
      ).not.toHaveLength(0);
    }
    // Два предупреждения о конце игры — один переключатель, но тексты разные.
    expect(kinds).toEqual(expect.arrayContaining(["session_10", "session_2", "session_end"]));
    expect(noticeSamples(STATE)).toHaveLength(15);
  });

  it("у примеров свои имена и номера", () => {
    const items = taskSamples(STATE).flatMap((group) => group.items);
    expect(new Set(items.map(({ task }) => task.id)).size).toBe(items.length);
    expect(new Set(habitSamples(STATE).map(({ habit }) => habit.id)).size).toBe(8);
    expect(gateStatuses).toHaveLength(8);
  });
});
