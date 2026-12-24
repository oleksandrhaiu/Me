import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_PREFS } from "@/lib/rules/prefs";
import { describe, expect, it, vi } from "vitest";
import { FocusScreen } from "@/components/focus/focus-screen";
import { GamesScreen } from "@/components/games/games-screen";
import { AppBody } from "@/components/shell/app-shell";
import { StateScreen } from "@/components/state-screen";
import { TaskHistory } from "@/components/history/task-history";
import { SleepParts } from "@/components/habits/habit-sleep";
import { SleepNow } from "@/components/sleep/sleep-now";
import { TodayProvider } from "@/components/today/today-provider";
import { TodayScreen } from "@/components/today/today-screen";
import { focusable } from "@/components/today/lists";
import { EMPTY_SIDEBAR } from "@/lib/rules/sidebar";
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
  archived: false,
  pinned: false,
  tags: [] as string[],
  listId: null,
  parentId: null,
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
  habits: [
    {
      id: "h",
      name: "Вода",
      done: true,
      streak: 3,
      best: 7,
      weekdays: null,
      rest: false,
      link: null,
      past: [],
    },
  ],
  gate: { status: "LOCKED_TASKS", limitMinutes: 0, remainingMinutes: 0, capMinutes: 120 },
  minutesPerPoint: 3,
  points: { total: 14, focus: 9, tasks: 0, habits: 5, focusMinutes: 12, untimedCapped: false },
  focus: { active: null, pomodoros: 0, presets: [], records: [] },
  recentGames: ["Dota 2"],
  favoriteGames: [],
  prefs: DEFAULT_PREFS,
  sleep: {
    status: "ok",
    bedtimeAt: "2026-03-03T21:00:00Z",
    wakeAt: "2026-03-04T05:00:00Z",
    restUntil: null,
    durationMinutes: 480,
    goalMinutes: 420,
  },
  sleepMarks: {
    bed: {
      day: "2026-03-05",
      state: "closed",
      at: null,
      opensAt: "2026-03-04T20:30:00Z",
      closesAt: "2026-03-04T22:30:00Z",
    },
    wake: {
      day: "2026-03-04",
      state: "done",
      at: "2026-03-04T05:00:00Z",
      opensAt: "2026-03-04T04:30:00Z",
      closesAt: "2026-03-04T06:30:00Z",
    },
  },
  nextSleep: {
    kind: "bed",
    opensAt: "2026-03-04T20:30:00Z",
    closesAt: "2026-03-04T22:30:00Z",
    isOpen: false,
  },
  tasks: [task("1", true), task("2", true), task("3", false)],
  lists: [],
  folders: [],
  sidebar: EMPTY_SIDEBAR,
  session: null,
  expiredSession: null,
  notices: [],
};

const PLAY = "Играть</button>";

const render = (changes: Partial<TodayState>, screen: ReactNode = <TodayScreen />) =>
  renderToStaticMarkup(
    <TodayProvider initialState={{ ...BASE, ...changes }}>
      <AppBody person={{ id: "me", name: "Я", emoji: null, photo: null }}>{screen}</AppBody>
    </TodayProvider>,
  ).replace(/<!-- -->/g, "");

describe("игры", () => {
  it("в списке дел их нет, пока ничего не идёт", () => {
    const html = render({});
    // Цель дня — ачивка: всплывает после сделанного дела, а не висит с открытия.
    expect(html).not.toContain("Ещё 16 очков");
    expect(html).toContain("Новая задача");
    expect(html).not.toContain("Идёт игра");
    expect(html).not.toContain(PLAY);
  });

  it("не открыты: показывают, что осталось сделать", () => {
    const html = render({}, <GamesScreen />);
    expect(html).toContain("Ещё 16 очков, и можно играть");
    expect(html).toContain("К задачам");
    expect(html).not.toContain(PLAY);
  });

  it("сон не отмечен, а играть после этого нельзя", () => {
    const html = render(
      {
        gate: { status: "LOCKED_SLEEP", limitMinutes: 0, remainingMinutes: 0, capMinutes: 0 },
        sleep: { ...BASE.sleep, status: "failed", wakeAt: null, durationMinutes: null },
      },
      <GamesScreen />,
    );
    expect(html).toContain("сегодня без игр");
    expect(html).not.toContain("К задачам");
  });

  it("активный таймер виден и среди дел", () => {
    const playing: Partial<TodayState> = {
      gate: { status: "IN_SESSION", limitMinutes: 120, remainingMinutes: 120, capMinutes: 120 },
      session: {
        id: "s",
        startedAt: "2026-03-04T12:00:00Z",
        endsAt: "2026-03-04T14:00:00Z",
        plannedMinutes: 120,
      },
    };
    for (const html of [render(playing), render(playing, <GamesScreen />)]) {
      expect(html).toContain("1:00:00");
      expect(html).toContain("Завершить");
    }
  });

  it("время сыграно", () => {
    const html = render(
      { gate: { status: "EXHAUSTED", limitMinutes: 120, remainingMinutes: 0, capMinutes: 120 } },
      <GamesScreen />,
    );
    expect(html).toContain("На сегодня всё");
    expect(html).not.toContain(PLAY);
  });

  it("после срыва сна можно играть меньше", () => {
    const html = render(
      {
        gate: { status: "PENALTY", limitMinutes: 45, remainingMinutes: 45, capMinutes: 45 },
        sleep: { ...BASE.sleep, status: "failed", wakeAt: null, durationMinutes: null },
      },
      <GamesScreen />,
    );
    expect(html).toContain(PLAY);
  });

  it("болеешь: отдых", () => {
    const rest: Partial<TodayState> = {
      mode: "sick",
      gate: { status: "REST", limitMinutes: 0, remainingMinutes: 0, capMinutes: 0 },
    };
    expect(render(rest, <GamesScreen />)).toContain("Сегодня отдых");
    const panel = render(rest, <StateScreen />);
    expect(panel).toMatch(/aria-checked="true"[^>]*>(?:(?!<button).)*Болею/);
    expect(panel).not.toContain("Поблажка");
  });
});

describe("сон сейчас", () => {
  it("вне окна показывает время отбоя, а не мёртвую кнопку", () => {
    const html = render({}, <SleepNow />);
    expect(html).toContain("Отбой в 23:30");
    expect(html).toContain("с 22:30");
    expect(html).not.toContain("Ложусь спать");
  });

  it("в окне появляется кнопка, и она видна среди дел", () => {
    const html = render({ nextSleep: { ...BASE.nextSleep, isOpen: true } });
    expect(html).toContain("Ложусь спать");
    expect(html).toContain("Отметь до 00:30");
  });
});

describe("экран дел", () => {
  it("в «Сегодня» только сегодняшние дела, важные сверху", () => {
    const html = render({
      tasks: [
        task("обычная", false),
        task("важная", false, { priority: 3, carriedFrom: "2026-03-03" }),
        task("завтрашняя", false, { day: "2026-03-05" }),
        task("без даты", false, { day: null }),
      ],
    });
    expect(html.indexOf("Задача важная")).toBeLessThan(html.indexOf("Задача обычная"));
    expect(html).not.toContain("Задача завтрашняя");
    expect(html).not.toContain("Задача без даты");
    // Как в Todoist: перенесённое со вчера — красное «Вчера», приоритет — цвет кружка.
    expect(html).toContain("Вчера");
    expect(html).toContain("border-high");
  });

  it("экран фокуса: пауза не прибавляет времени", () => {
    const html = render(
      {
        focus: {
          ...BASE.focus,
          active: {
            id: "f",
            taskId: "3",
            title: null,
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

  it("подзадача стоит под главным делом, закреплённое сверху", () => {
    const html = render({
      tasks: [
        task("главная", false),
        task("важная", false, { priority: 3 }),
        task("часть", false, { parentId: "главная" }),
        task("старая", true, { parentId: "главная", day: "2026-03-01" }),
        task("сверху", false, { pinned: true, tags: ["дом"] }),
      ],
    });
    const order = ["сверху", "важная", "главная", "часть"].map((id) =>
      html.indexOf(`>Задача ${id}<`),
    );
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(0);
    expect(html).toContain("1/2");
    expect(html).toContain("#дом");
    expect(html).not.toContain("Задача старая");
    // Подзадачи видны под делом: отступ без линий, счёт в строке не повторяем.
    expect(html).toContain("data-nested");
    expect(html).not.toContain(">1/2<");
    expect(html).not.toContain("1/2</span>");
  });

  it("свои таймеры и записи за день", () => {
    const html = render(
      {
        focus: {
          ...BASE.focus,
          presets: [{ id: "p", title: "Чтение", minutes: 45 }],
          records: [
            {
              id: "r",
              taskId: null,
              title: "Отчёт",
              startedAt: "2026-03-04T10:00:00Z",
              minutes: 20,
              manual: true,
            },
          ],
        },
      },
      <FocusScreen />,
    );
    expect(html).toContain("Чтение");
    expect(html).toContain("45\u00a0мин");
    expect(html).toContain("Отчёт");
    expect(html).toContain("12:00 – 12:20, вручную");
  });

  it("архивное дело уходит из списка", () => {
    const html = render({
      tasks: [task("спрятанная", true, { archived: true }), task("видимая", false)],
    });
    expect(html).not.toContain("Задача спрятанная");
    expect(html).toContain("Задача видимая");
  });

  it("на фокусе можно выбрать дело на другой день и без даты", () => {
    const tasks = [
      task("later", false, { day: "2026-03-07" }),
      task("inbox", false, { day: null }),
      task("now", false),
      task("ready", true),
    ];
    expect(focusable(tasks, BASE.dayDate).map(({ id }) => id)).toEqual(["now", "later", "inbox"]);
  });

  it("вкладки: порядок, описание и скрытые", () => {
    const html = render({
      lists: [{ id: "a", title: "Работа", color: null, folderId: null }],
      sidebar: {
        order: ["inbox", "today"],
        show: { upcoming: "never", "list:a": "filled" },
        notes: { today: "Главное за день" },
        nav: [],
      },
    });
    expect(html.indexOf("Входящие")).toBeLessThan(html.indexOf(">Сегодня<"));
    expect(html).toContain("Главное за день");
    expect(html).not.toContain("Предстоящие");
    expect(html).not.toContain(">Работа<");
  });
});

it("корзина: подзадача, ушедшая вместе с главным делом, отдельной строкой не стоит", () => {
  const removed = (id: string, extra = {}) => ({
    id,
    title: `Убрана ${id}`,
    day: "2026-03-04",
    note: null,
    difficulty: "easy" as const,
    done: false,
    listId: null,
    parentId: null as string | null,
    archivedAt: "2026-03-04T10:00:00Z",
    ...extra,
  });
  const tasks = [
    removed("главная"),
    removed("часть", { parentId: "главная" }),
    removed("давняя", { parentId: "главная", archivedAt: "2026-03-03T10:00:00Z" }),
  ];
  const html = render({}, <TaskHistory kind="archive" first={{ tasks, more: false }} />);
  expect(html).toContain("Убрана главная");
  expect(html).toContain("Убрана давняя");
  expect(html).not.toContain("Убрана часть");
  expect(html).toContain("Очистить корзину");
});

it("привычка сна: лёг под утро — подъём через 5 часов сна, а не до конца окна", () => {
  const night = {
    ...BASE.sleep,
    status: "failed" as const,
    bedtimeAt: "2026-03-04T04:53:00Z",
    wakeAt: null,
  };
  const wake = {
    ...BASE.sleepMarks.wake,
    state: "open" as const,
    closesAt: "2026-03-04T06:30:00Z",
  };
  const sleepMarks = { ...BASE.sleepMarks, wake };
  const parts = <SleepParts link="sleep" />;
  const late = render(
    { sleep: { ...night, restUntil: "2026-03-04T10:05:00Z" }, sleepMarks },
    parts,
  );
  expect(late).toContain("06:53");
  expect(late).toContain("в 12:05");
  expect(late).not.toContain("до 08:30");
  expect(render({ sleep: night, sleepMarks }, parts)).toContain("до 08:30");
});
