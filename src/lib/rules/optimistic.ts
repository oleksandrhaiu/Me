import type { TodayState } from "@/lib/today/types";
import { focusSeconds } from "./focus";
import type { Difficulty } from "./points";

/**
 * Как экран выглядит сразу после действия, пока сервер не ответил. Шлюз, сон и
 * таймер здесь не трогаем: их определяет только сервер.
 */
export type Optimistic = (state: TodayState) => TodayState;

export const withTask =
  (id: string, title: string, difficulty: Difficulty, plan: string | null): Optimistic =>
  (state) => ({
    ...state,
    tasks: {
      ...state.tasks,
      items: [
        ...state.tasks.items,
        {
          id,
          title,
          isImportant: difficulty === "hard",
          difficulty,
          plan,
          felt: null,
          focusMinutes: 0,
          done: false,
          note: null,
          carryCount: 0,
          keepReason: null,
          needsDecision: false,
        },
      ],
    },
  });

export const withoutTask =
  (id: string): Optimistic =>
  (state) => ({
    ...state,
    tasks: { ...state.tasks, items: state.tasks.items.filter((task) => task.id !== id) },
  });

export const withKeptTask =
  (id: string, keepReason: string): Optimistic =>
  (state) => ({
    ...state,
    tasks: {
      ...state.tasks,
      items: state.tasks.items.map((task) =>
        task.id === id ? { ...task, keepReason, needsDecision: false } : task,
      ),
    },
  });

export const withFelt =
  (id: string, felt: Difficulty): Optimistic =>
  (state) => ({
    ...state,
    tasks: {
      ...state.tasks,
      items: state.tasks.items.map((task) => (task.id === id ? { ...task, felt } : task)),
    },
  });

/** now — примерное серверное время: точные минуты посчитает сервер. */
export const withFocusStarted =
  (id: string, taskId: string | null, plannedMinutes: number | null, now: number): Optimistic =>
  (state) => ({
    ...state,
    focus: {
      ...state.focus,
      active: {
        id,
        taskId,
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

export const withoutReview: Optimistic = (state) => ({ ...state, review: null });

export const withHabit =
  (id: string, name: string): Optimistic =>
  (state) => ({
    ...state,
    habits: [...state.habits, { id, name, done: false, streak: 0, best: 0 }],
  });

export const withoutHabit =
  (id: string): Optimistic =>
  (state) => ({ ...state, habits: state.habits.filter((habit) => habit.id !== id) });
