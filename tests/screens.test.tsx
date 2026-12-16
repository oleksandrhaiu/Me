import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FocusScreen } from "@/components/focus/focus-screen";
import { AppBody } from "@/components/shell/app-shell";
import { TodayProvider } from "@/components/today/today-provider";
import { TodayScreen } from "@/components/today/today-screen";
import type { TodayState } from "@/lib/today/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));

const task = (id: string, done: boolean, extra = {}) => ({
  id,
  title: `Задача ${id}`,
  day: "2026-03-04" as string | null,
  priority: 0 as const,
  difficulty: "medium" as const,
  plan: null,
  felt: null,
  focusMinutes: 0,
  done,
  note: null,
  carryCount: 0,
  keepReason: null,
  needsDecision: false,
  ...extra,
});

const BASE: TodayState = {
  serverTime: "2026-03-04T13:00:00Z",
  timeZone: "Europe/Kyiv",
  dayDate: "2026-03-04",
  closesAt: "2026-03-05T02:00:00Z",
  mode: "normal",
  grace: { target: null, left: 2 },
  emergency: { left: 2, grantsMinutes: 60, costStreak: 5, costBankMinutes: 8 },
  weekendBankMinutes: 15,
  habits: [{ id: "h", name: "Вода", done: true, streak: 3, best: 7 }],
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0, capMinutes: 120 },
  points: { total: 14, focus: 9, tasks: 0, habits: 5, focusMinutes: 12, untimedCapped: false },
  focus: { active: null, pomodoros: 0 },
  recentGames: ["Dota 2"],
  review: null,
  urgePlan: "",
  sleep: {
    status: "ok",
    bedtimeAt: "2026-03-03T21:00:00Z",
    wakeAt: "2026-03-04T05:00:00Z",
    durationMinutes: 480,
    goalMinutes: 420,
  },
  nextSleep: {
    kind: "bed",
    opensAt: "2026-03-04T20:30:00Z",
    closesAt: "2026-03-04T22:30:00Z",
    isOpen: false,
  },
  tasks: [task("1", true), task("2", true), task("3", false)],
  session: null,
  expiredSession: null,
  notices: [],
};

const PLAY = ">Играть</button>";

const render = (changes: Partial<TodayState>, screen: ReactNode = <TodayScreen />) =>
  renderToStaticMarkup(
    <TodayProvider initialState={{ ...BASE, ...changes }}>
      <AppBody>
        {screen}
      </AppBody>
    </TodayProvider>,
  ).replace(/<!-- -->/g, "");

describe("экран «Сегодня» в разных состояниях", () => {
  it("время ещё не заработано", () => {
    const html = render({});
    expect(html).toContain("Сделано 2 из 3");
    expect(html).toContain("Новая задача");
    expect(html).toContain("Появятся после 18м фокуса");
    expect(html).not.toContain(PLAY);
    expect(html).toContain("07:00</span> · 8ч");
    expect(html).toContain("откроется в 22:30");
  });

  it("активный таймер", () => {
    const html = render({
      gate: { status: "IN_SESSION", limitMinutes: 120, remainingMinutes: 120, capMinutes: 120 },
      session: {
        id: "s",
        startedAt: "2026-03-04T12:00:00Z",
        endsAt: "2026-03-04T14:00:00Z",
        plannedMinutes: 120,
      },
    });
    expect(html).toContain("1:00:00");
    expect(html).toContain("Завершить");
    expect(html).not.toContain(PLAY);
  });

  it("исчерпанный банк", () => {
    const html = render({ gate: { status: "EXHAUSTED", limitMinutes: 120, remainingMinutes: 0, capMinutes: 120 } });
    expect(html).toContain("На сегодня хватит");
    expect(html).not.toContain(PLAY);
  });

  it("частичный срыв: сон провален, штрафной сеанс", () => {
    const html = render({
      gate: { status: "PENALTY", limitMinutes: 45, remainingMinutes: 45, capMinutes: 120 },
      sleep: { ...BASE.sleep, status: "failed", wakeAt: null, durationMinutes: null },
    });
    expect(html).toContain("45м</p>");
    expect(html).toContain("Сон провален");
    expect(html).toContain(PLAY);
  });

  it("больничный без игр", () => {
    const html = render({
      mode: "sick",
      gate: { status: "REST", limitMinutes: 0, remainingMinutes: 0, capMinutes: 120 },
    });
    expect(html).toContain("Отдыхай, сегодня без игр");
    expect(html).toContain("Отменить больничный");
    expect(html).not.toContain(PLAY);
    expect(html).not.toContain("Щадящий день ·");
  });

  it("в «Сегодня» только сегодняшние дела, важные сверху", () => {
    const html = render({
      tasks: [
        task("обычная", false),
        task("важная", false, { priority: 3, carryCount: 3, needsDecision: true }),
        task("завтрашняя", false, { day: "2026-03-05" }),
        task("без даты", false, { day: null }),
      ],
    });
    expect(html.indexOf("Задача важная")).toBeLessThan(html.indexOf("Задача обычная"));
    expect(html).not.toContain("Задача завтрашняя");
    expect(html).not.toContain("Задача без даты");
    expect(html).toContain("↻ 3");
    expect(html).toContain("Реши судьбу");
  });

  it("после игры спрашивает, как прошло", () => {
    expect(render({ review: { id: "s", game: "Dota 2" } })).toContain("Как после игры в Dota 2?");
  });

  it("экран фокуса: пауза не прибавляет времени", () => {
    const html = render(
      {
        focus: {
          pomodoros: 0,
          active: {
            id: "f",
            taskId: "3",
            plannedMinutes: 25,
            resumedAt: null,
            activeSeconds: 300,
            distractions: ["Проверить почту"],
          },
        },
      },
      <FocusScreen />,
    );
    expect(html).toContain("20:00");
    expect(html).toContain("Продолжить");
    expect(html).toContain("Задача 3");
    expect(html).toContain("Проверить почту");
  });

  it("на фокусе можно выбрать дело на другой день и без даты", () => {
    const html = render(
      {
        tasks: [
          task("later", false, { day: "2026-03-07" }),
          task("inbox", false, { day: null }),
          task("now", false),
          task("ready", true),
        ],
      },
      <FocusScreen />,
    );
    const at = (id: string) => html.indexOf(`Задача ${id}`);
    expect(at("now")).toBeGreaterThan(0);
    expect(at("later")).toBeGreaterThan(at("now"));
    expect(at("inbox")).toBeGreaterThan(at("later"));
    expect(at("ready")).toBe(-1);
  });
});
