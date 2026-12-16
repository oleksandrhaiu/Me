import type { TodayState } from "@/lib/today/types";

/**
 * Как экран выглядит сразу после действия, пока сервер не ответил. Шлюз, сон и
 * таймер здесь не трогаем: их определяет только сервер.
 */
export type Optimistic = (state: TodayState) => TodayState;

export const withTask =
  (id: string, title: string, isImportant: boolean): Optimistic =>
  (state) => ({
    ...state,
    tasks: {
      ...state.tasks,
      items: [
        ...state.tasks.items,
        {
          id,
          title,
          isImportant,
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

export const withHabit =
  (id: string, name: string): Optimistic =>
  (state) => ({
    ...state,
    habits: [...state.habits, { id, name, done: false, streak: 0, best: 0 }],
  });

export const withoutHabit =
  (id: string): Optimistic =>
  (state) => ({ ...state, habits: state.habits.filter((habit) => habit.id !== id) });
