import { byPriority } from "@/lib/rules/tasks";
import type { TodayTask } from "@/lib/today/types";

export type ListKey = "today" | "upcoming" | "inbox";

export const LISTS: { key: ListKey; label: string; empty: string; icon: string }[] = [
  {
    key: "today",
    label: "Сегодня",
    empty: "На сегодня дел нет. Добавь первое: с него и начнётся день",
    icon: "M5 1.5v2m6-2v2M2.5 6.5h11M4 3h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 12 14H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 3Zm4 5.5v2",
  },
  {
    key: "upcoming",
    label: "Предстоящие",
    empty: "Здесь будут дела на завтра и дальше",
    icon: "M2.5 4h8M2.5 8h11m-11 4h6m3-1.5 2 1.5-2 1.5",
  },
  {
    key: "inbox",
    label: "Входящие",
    empty: "Сюда складывай всё, чему пока нет даты",
    icon: "M2 9.5h3.5l1 2h3l1-2H14M4 3h8l2 6.5V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9.5L4 3Z",
  },
];

/** Дела, по которым можно запустить таймер: сначала сегодняшние, потом остальные. */
export function focusable(tasks: TodayTask[], today: string): TodayTask[] {
  return LISTS.flatMap(({ key }) => tasksOf(key, tasks, today)).filter((task) => !task.done);
}

export function tasksOf(list: ListKey, tasks: TodayTask[], today: string): TodayTask[] {
  if (list === "today") return byPriority(tasks.filter((task) => task.day === today));
  if (list === "inbox") return byPriority(tasks.filter((task) => task.day === null));
  return byPriority(tasks.filter((task) => task.day !== null && task.day > today)).toSorted((a, b) =>
    a.day!.localeCompare(b.day!),
  );
}
