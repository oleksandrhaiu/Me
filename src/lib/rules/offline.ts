import type { TodayState } from "@/lib/today/types";

/** Отметка задачи или привычки, которую можно сделать без сети и отправить позже. */
export interface Mark {
  method: string;
  path: string;
  body: { done?: boolean; note?: string; dayDate: string; clientAt: string };
}

const TASK = /^\/api\/tasks\/([^/]+)$/;
const HABIT = /^\/api\/habits\/([^/]+)\/check$/;

/** Превращает запрос в отметку. Сон, сессии и правка списка офлайн не принимаются. */
export function toMark(
  method: string,
  path: string,
  body: unknown,
  dayDate: string,
  clientAt: Date,
): Mark | null {
  const isTask = method === "PATCH" && TASK.test(path);
  const isHabit = method === "POST" && HABIT.test(path);
  if (!isTask && !isHabit) return null;

  const { done, note, ...rest } = (body ?? {}) as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return null;
  return {
    method,
    path,
    body: {
      ...(typeof done === "boolean" && { done }),
      ...(typeof note === "string" && { note }),
      dayDate,
      clientAt: clientAt.toISOString(),
    },
  };
}

/**
 * Накладывает неотправленные отметки на последнее состояние сервера. Шлюз здесь
 * намеренно не пересчитывается: его состояние определяет только сервер.
 */
export function applyMarks(state: TodayState, marks: Mark[]): TodayState {
  return marks.reduce((current, { path, body }) => {
    if (body.dayDate !== current.dayDate) return current;
    const taskId = path.match(TASK)?.[1];
    const habitId = path.match(HABIT)?.[1];
    return {
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              done: body.done ?? task.done,
              note: body.note ?? task.note,
              // Сделанное раньше срока засчитывается сегодня.
              day: body.done ? current.dayDate : task.day,
            }
          : task,
      ),
      habits: current.habits.map((habit) =>
        habit.id === habitId && body.done !== undefined && body.done !== habit.done
          ? { ...habit, done: body.done, streak: habit.streak + (body.done ? 1 : -1) }
          : habit,
      ),
    };
  }, state);
}
