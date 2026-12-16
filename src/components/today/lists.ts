import { byPriority } from "@/lib/rules/tasks";
import type { TaskList, TodayTask } from "@/lib/today/types";

/** Встроенный список, свой список или метка. */
export type ListKey = "today" | "upcoming" | "inbox" | `list:${string}` | `tag:${string}`;

export const LISTS: { key: ListKey; label: string; empty: string; icon: string }[] = [
  {
    key: "today",
    label: "Сегодня",
    empty: "На сегодня пусто",
    icon: "M5 1.5v2m6-2v2M2.5 6.5h11M4 3h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 12 14H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 3Zm4 5.5v2",
  },
  {
    key: "upcoming",
    label: "Предстоящие",
    empty: "Ничего не запланировано",
    icon: "M2.5 4h8M2.5 8h11m-11 4h6m3-1.5 2 1.5-2 1.5",
  },
  {
    key: "inbox",
    label: "Входящие",
    empty: "Дела без даты и списка появятся здесь",
    icon: "M2 9.5h3.5l1 2h3l1-2H14M4 3h8l2 6.5V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9.5L4 3Z",
  },
];

export const withEmoji = ({ title, emoji }: { title: string; emoji: string | null }) =>
  emoji ? `${emoji} ${title}` : title;

export function listInfo(key: ListKey, lists: TaskList[]): {
  label: string;
  empty: string;
} {
  const builtIn = LISTS.find((list) => list.key === key);
  if (builtIn) return builtIn;
  if (key.startsWith("tag:")) return { label: `#${key.slice(4)}`, empty: "С этой меткой дел нет" };
  const own = lists.find(({ id }) => key === `list:${id}`);
  return { label: own ? withEmoji(own) : "Список", empty: "В списке пусто" };
}

/** Список, в котором дело точно видно. */
export function homeOf(task: TodayTask, today: string): ListKey {
  if (task.day !== null) return task.day > today ? "upcoming" : "today";
  return task.listId ? `list:${task.listId}` : "inbox";
}

/** Дела, по которым можно запустить таймер: сегодняшние, будущие, потом без даты. */
export function focusable(all: TodayTask[], today: string): TodayTask[] {
  const open = all.filter((task) => !task.done && !task.archived);
  return [
    ...tasksOf("today", open, today),
    ...tasksOf("upcoming", open, today),
    ...byPriority(open.filter((task) => task.day === null)),
  ];
}

export function tasksOf(list: ListKey, all: TodayTask[], today: string): TodayTask[] {
  // Подзадачи, сделанные в прошлые дни, нужны только для счёта у главного дела.
  const tasks = byPriority(
    all.filter((task) => !task.archived && (task.day === null || task.day >= today)),
  );
  if (list === "today") return tasks.filter((task) => task.day === today);
  if (list === "inbox") return tasks.filter((task) => task.day === null && task.listId === null);
  if (list === "upcoming") {
    return tasks
      .filter((task) => task.day !== null && task.day > today)
      .toSorted((a, b) => a.day!.localeCompare(b.day!));
  }
  if (list.startsWith("tag:")) return tasks.filter((task) => task.tags.includes(list.slice(4)));
  return tasks.filter((task) => `list:${task.listId}` === list);
}

/** Ставит подзадачи сразу под главным делом, если оба видны рядом. */
export function nest(
  tasks: TodayTask[],
  sameDay: boolean,
): { task: TodayTask; nested: boolean }[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const parentOf = (task: TodayTask) => {
    const parent = task.parentId ? byId.get(task.parentId) : undefined;
    return parent && (!sameDay || parent.day === task.day) ? parent.id : null;
  };
  const children = Map.groupBy(tasks, parentOf);
  return (children.get(null) ?? []).flatMap((task) => [
    { task, nested: false },
    ...(children.get(task.id) ?? []).map((child) => ({ task: child, nested: true })),
  ]);
}

/** Метки открытых дел по алфавиту. */
export function tagsOf(tasks: TodayTask[]): string[] {
  const open = tasks.filter((task) => !task.done && !task.archived);
  return [...new Set(open.flatMap((task) => task.tags))].toSorted((a, b) => a.localeCompare(b, "ru"));
}
