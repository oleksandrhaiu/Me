import type { ListFolder, TaskList, TodayState, TodayTask } from "@/lib/today/types";
import { focusSeconds } from "./focus";
import { isDue, type Schedule } from "./habit-days";
import type { Part } from "./habit-part";
import type { ListColor } from "./list-color";
import type { Sidebar } from "./sidebar";

/**
 * Как экран выглядит сразу после действия, пока сервер не ответил. Шлюз, сон и
 * таймер здесь не трогаем: их определяет только сервер.
 */
export type Optimistic = (state: TodayState) => TodayState;

export const withTask =
  (
    task: Pick<TodayTask, "id" | "title" | "difficulty" | "priority" | "day"> & Partial<TodayTask>,
  ): Optimistic =>
  (state) => ({
    ...state,
    tasks: [
      ...state.tasks,
      {
        done: false,
        note: null,
        plan: null,
        felt: null,
        focusMinutes: 0,
        carryCount: 0,
        keepReason: null,
        needsDecision: false,
        archived: false,
        pinned: false,
        tags: [],
        listId: null,
        parentId: null,
        ...task,
      },
    ],
  });

export const withTaskPatch =
  (id: string, patch: Partial<TodayTask>): Optimistic =>
  (state) => ({
    ...state,
    tasks: state.tasks.map((task) =>
      task.id === id
        ? // Дату поставили руками — дело уже не «перенесено со вчера».
          { ...task, ...patch, ...("day" in patch && { carriedFrom: null }) }
        : task,
    ),
  });

const put = <T extends { id: string }>(items: T[], item: T): T[] =>
  items.some(({ id }) => id === item.id)
    ? items.map((current) => (current.id === item.id ? item : current))
    : [...items, item];

export const withList =
  (list: TaskList): Optimistic =>
  (state) => ({ ...state, lists: put(state.lists, list) });

export const withFolder =
  (folder: ListFolder): Optimistic =>
  (state) => ({ ...state, folders: put(state.folders, folder) });

export const withoutFolder =
  (id: string): Optimistic =>
  (state) => ({
    ...state,
    folders: state.folders.filter((folder) => folder.id !== id),
    lists: state.lists.map((list) => (list.folderId === id ? { ...list, folderId: null } : list)),
  });

export const withoutList =
  (id: string): Optimistic =>
  (state) => ({
    ...state,
    lists: state.lists.filter((list) => list.id !== id),
    tasks: state.tasks.map((task) => (task.listId === id ? { ...task, listId: null } : task)),
  });

export const withSidebar =
  (sidebar: Sidebar): Optimistic =>
  (state) => ({ ...state, sidebar });

/** now — примерное серверное время: точные минуты посчитает сервер. */
export const withFocusStarted =
  (
    id: string,
    taskId: string | null,
    plannedMinutes: number | null,
    now: number,
    title: string | null = null,
  ): Optimistic =>
  (state) => ({
    ...state,
    focus: {
      ...state.focus,
      active: {
        id,
        taskId,
        title,
        plannedMinutes,
        resumedAt: new Date(now).toISOString(),
        activeSeconds: 0,
        distractions: [],
      },
    },
  });

const withFocus =
  (
    change: (active: NonNullable<TodayState["focus"]["active"]>) => TodayState["focus"]["active"],
  ): Optimistic =>
  (state) =>
    state.focus.active
      ? { ...state, focus: { ...state.focus, active: change(state.focus.active) } }
      : state;

export const withFocusTask = (taskId: string | null): Optimistic =>
  withFocus((active) => ({ ...active, taskId, title: taskId ? active.title : null }));

export const withFocusPaused = (now: number): Optimistic =>
  withFocus((active) => ({ ...active, activeSeconds: focusSeconds(active, now), resumedAt: null }));

export const withFocusResumed = (now: number): Optimistic =>
  withFocus((active) => ({ ...active, resumedAt: new Date(now).toISOString() }));

export const withoutFocus: Optimistic = withFocus(() => null);

export const withDistraction = (text: string): Optimistic =>
  withFocus((active) => ({ ...active, distractions: [...active.distractions, text] }));

export const withFavorites =
  (favoriteGames: string[]): Optimistic =>
  (state) => ({ ...state, favoriteGames });

/** Что в привычке можно поменять: название, расписание, даты, напоминание и связь со сном. */
export interface HabitPatch {
  name?: string;
  /** Один смайлик или null. */
  emoji?: string | null;
  /** Цвет кольца и отметок. null — цвет «сделано». */
  color?: ListColor | null;
  /** Время дня. null — любое. */
  part?: Part | null;
  /** Цель числом (rules/habit-goal.ts). null — обычная отметка. */
  goal?: number | null;
  unit?: string | null;
  step?: number;
  weekdays?: Schedule;
  link?: "wake" | "sleep" | null;
  /** Во сколько напомнить: сколько угодно раз в день. */
  reminds?: string[];
  /** Первый и последний день. null — с дня, когда завели, и без срока. */
  starts?: string | null;
  ends?: string | null;
}

export const withHabit =
  (
    id: string,
    {
      name = "",
      emoji = null,
      color = null,
      part = null,
      goal = null,
      unit = null,
      step = 1,
      weekdays = null,
      link = null,
      reminds = [],
      starts = null,
      ends = null,
    }: HabitPatch,
  ): Optimistic =>
  (state) => ({
    ...state,
    habits: [
      ...state.habits,
      {
        id,
        name,
        emoji,
        color,
        part,
        goal,
        unit,
        step,
        amount: 0,
        done: false,
        streak: 0,
        best: 0,
        weekdays,
        reminds,
        rest: !isDue({ weekdays, starts, ends }, state.dayDate),
        starts,
        ends,
        link,
        past: [false, false, false, false, false, false],
        since: starts ?? state.dayDate,
      },
    ],
  });

export const withHabitPatch =
  (id: string, patch: HabitPatch): Optimistic =>
  (state) => ({
    ...state,
    habits: state.habits.map((habit) => {
      if (habit.id !== id) return habit;
      const next = { ...habit, ...patch };
      return {
        ...next,
        since: next.starts ?? next.since,
        rest: !isDue(next, state.dayDate),
      };
    }),
  });

/** Пропустить сегодня или передумать. */
export const withHabitSkip =
  (id: string, skipped: boolean): Optimistic =>
  (state) => ({
    ...state,
    habits: state.habits.map((habit) => {
      if (habit.id !== id) return habit;
      const others = (habit.skips ?? []).filter((day) => day !== state.dayDate);
      return { ...habit, skips: skipped ? [...others, state.dayDate] : others };
    }),
  });

export const withoutHabit =
  (id: string): Optimistic =>
  (state) => ({ ...state, habits: state.habits.filter((habit) => habit.id !== id) });

/** Привычки в новом порядке. Кого в нём нет, те в конце. */
export const withHabitOrder =
  (order: string[]): Optimistic =>
  (state) => {
    const place = ({ id }: { id: string }) =>
      order.includes(id) ? order.indexOf(id) : order.length;
    return { ...state, habits: state.habits.toSorted((a, b) => place(a) - place(b)) };
  };
