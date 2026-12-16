import type { TaskList, TodayState, TodayTask } from "@/lib/today/types";
import { focusSeconds } from "./focus";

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
    tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
  });

export const withoutTask =
  (id: string): Optimistic =>
  (state) => ({
    ...state,
    tasks: state.tasks
      .filter((task) => task.id !== id)
      .map((task) => (task.parentId === id ? { ...task, parentId: null } : task)),
  });

export const withList =
  (list: TaskList): Optimistic =>
  (state) => ({
    ...state,
    lists: state.lists.some(({ id }) => id === list.id)
      ? state.lists.map((item) => (item.id === list.id ? list : item))
      : [...state.lists, list],
  });

export const withoutList =
  (id: string): Optimistic =>
  (state) => ({
    ...state,
    lists: state.lists.filter((list) => list.id !== id),
    tasks: state.tasks.map((task) => (task.listId === id ? { ...task, listId: null } : task)),
  });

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
  (change: (active: NonNullable<TodayState["focus"]["active"]>) => TodayState["focus"]["active"]): Optimistic =>
  (state) =>
    state.focus.active
      ? { ...state, focus: { ...state.focus, active: change(state.focus.active) } }
      : state;

export const withFocusPaused = (now: number): Optimistic =>
  withFocus((active) => ({ ...active, activeSeconds: focusSeconds(active, now), resumedAt: null }));

export const withFocusResumed = (now: number): Optimistic =>
  withFocus((active) => ({ ...active, resumedAt: new Date(now).toISOString() }));

export const withoutFocus: Optimistic = withFocus(() => null);

export const withDistraction = (text: string): Optimistic =>
  withFocus((active) => ({ ...active, distractions: [...active.distractions, text] }));

export const withHabit =
  (id: string, name: string): Optimistic =>
  (state) => ({
    ...state,
    habits: [...state.habits, { id, name, done: false, streak: 0, best: 0 }],
  });

export const withoutHabit =
  (id: string): Optimistic =>
  (state) => ({ ...state, habits: state.habits.filter((habit) => habit.id !== id) });
