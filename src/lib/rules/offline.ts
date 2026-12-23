import type { TodayState } from "@/lib/today/types";
import { marked } from "./habit-goal";

/** Отметка задачи или привычки, которую можно сделать без сети и отправить позже. */
export interface Mark {
  method: string;
  path: string;
  body: { done?: boolean; amount?: number; note?: string; dayDate: string; clientAt: string };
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

  const { done, amount, note, ...rest } = (body ?? {}) as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return null;
  return {
    method,
    path,
    body: {
      ...(typeof done === "boolean" && { done }),
      ...(isHabit && typeof amount === "number" && { amount }),
      ...(typeof note === "string" && { note }),
      dayDate,
      clientAt: clientAt.toISOString(),
    },
  };
}

const HABIT_DAY = /^\/api\/habits\/[^/]+\/days$/;

/** Действие что-то завершило: сделана задача, отмечена привычка или её цель набрана целиком. */
export function isCompleting(
  { habits }: Pick<TodayState, "habits">,
  method: string,
  path: string,
  body: unknown,
): boolean {
  const { done, amount } = (body ?? {}) as { done?: unknown; amount?: unknown };
  if (method === "PATCH") return TASK.test(path) && done === true;
  if (method !== "POST") return false;
  const id = path.match(HABIT)?.[1];
  if (typeof amount !== "number") return done === true && (Boolean(id) || HABIT_DAY.test(path));
  // Число прибавляют по шагу: звучит только тот, что закрыл цель.
  const habit = habits.find((item) => item.id === id);
  return Boolean(habit?.goal && !habit.done && amount >= habit.goal);
}

/**
 * Очередь с новой отметкой. Набирают число быстро, поэтому следующее заменяет прежнее, ещё не отправленное.
 * Первую в очереди не трогаем: она уже может быть в пути.
 */
export function withMark(marks: Mark[], mark: Mark): Mark[] {
  const last = marks.at(-1);
  const same =
    marks.length > 1 &&
    last?.path === mark.path &&
    last.body.dayDate === mark.body.dayDate &&
    last.body.amount !== undefined &&
    mark.body.amount !== undefined;
  return [...(same ? marks.slice(0, -1) : marks), mark];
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
      tasks: current.tasks.map((task) => {
        if (task.id !== taskId) return task;
        const note = body.note ?? task.note;
        if (body.done === undefined || body.done === task.done) return { ...task, note };
        // Как на сервере: сделанное засчитывается сегодня, но остаётся в своём разделе,
        // а снятая отметка возвращает дело на прежний день, прошедший — на сегодня.
        if (body.done) {
          return {
            ...task,
            note,
            done: true,
            day: current.dayDate,
            doneFrom: task.day,
            doneAt: body.clientAt,
          };
        }
        const before = task.doneFrom === undefined ? task.day : task.doneFrom;
        return {
          ...task,
          note,
          done: false,
          day: before !== null && before < current.dayDate ? current.dayDate : before,
          doneFrom: undefined,
          doneAt: null,
        };
      }),
      habits: current.habits.map((habit) =>
        habit.id === habitId ? marked(habit, body, state.dayDate) : habit,
      ),
    };
  }, state);
}
