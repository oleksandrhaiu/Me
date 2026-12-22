import { currentLocale, t } from "@/lib/i18n";
import { ICONS } from "@/components/icon";
import { inOrder } from "@/lib/rules/sidebar";
import { byPriority } from "@/lib/rules/tasks";
import type { ListFolder, TaskList, TodayState, TodayTask } from "@/lib/today/types";

/** Встроенный список, свой список или метка. */
export type ListKey = "today" | "upcoming" | "inbox" | "all" | `list:${string}` | `tag:${string}`;

/** Всё, что стоит в колонке: ещё папки и два отдельных экрана. */
export type TabKey = ListKey | "done" | "archive" | `folder:${string}`;

export const LISTS: { key: ListKey; label: string; note: string; empty: string; icon: string }[] = [
  {
    key: "today",
    get label() {
      return t("Сегодня");
    },
    get note() {
      return t("Задачи на этот день");
    },
    get empty() {
      return t("На сегодня пусто");
    },
    icon: "M5 1.5v2m6-2v2M2.5 6.5h11M4 3h8a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 12 14H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 3Zm4 5.5v2",
  },
  {
    key: "upcoming",
    get label() {
      return t("Предстоящие");
    },
    get note() {
      return t("Всё, у чего дата впереди");
    },
    get empty() {
      return t("Ничего не запланировано");
    },
    icon: "M2.5 4h8M2.5 8h11m-11 4h6m3-1.5 2 1.5-2 1.5",
  },
  {
    key: "inbox",
    get label() {
      return t("Входящие");
    },
    get note() {
      return t("Задачи без даты и списка");
    },
    get empty() {
      return t("Задачи без даты и списка появятся здесь");
    },
    icon: "M2 9.5h3.5l1 2h3l1-2H14M4 3h8l2 6.5V12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V9.5L4 3Z",
  },
  {
    key: "all",
    get label() {
      return t("Все");
    },
    get note() {
      return t("Все открытые задачи");
    },
    get empty() {
      return t("Открытых задач нет");
    },
    icon: "M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z",
  },
];

export const PAGES: { key: "done" | "archive"; label: string; note: string; icon: string }[] = [
  {
    key: "done",
    get label() {
      return t("Выполненные");
    },
    get note() {
      return t("Блок внизу каждого списка");
    },
    icon: ICONS.done,
  },
  {
    key: "archive",
    get label() {
      return t("Корзина");
    },
    get note() {
      return t("Удалённые задачи");
    },
    icon: ICONS.trash,
  },
];
export const BUILT_IN: { key: TabKey; label: string; note: string; icon: string }[] = [
  ...LISTS,
  ...PAGES,
];

export function listInfo(
  key: ListKey,
  lists: TaskList[],
): {
  label: string;
  empty: string;
} {
  const builtIn = LISTS.find((list) => list.key === key);
  if (builtIn) return builtIn;
  if (key.startsWith("tag:"))
    return { label: `#${key.slice(4)}`, empty: t("С этой меткой задач нет") };
  const own = lists.find(({ id }) => key === `list:${id}`);
  return { label: own ? own.title : t("Список"), empty: t("В списке пусто") };
}

/** С какого дня дело просрочено: дата прошла или его перенесли с прошлого дня. */
export function overdueSince(task: TodayTask, today: string): string | null {
  if (task.done || task.day === null || task.day > today) return null;
  return task.day < today ? task.day : (task.carriedFrom ?? null);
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

/** Раздел дела по дате: сделанное — по дню, где оно лежало до отметки. */
const placeOf = (task: TodayTask) =>
  task.done && task.doneFrom !== undefined ? task.doneFrom : task.day;

/**
 * Дела раздела. Сделанное, как в TickTick, остаётся в своём разделе: во «Входящих», списке,
 * по метке и во «Всех» — за последние дни, в «Сегодня» — только сделанное сегодня.
 */
export function tasksOf(list: ListKey, all: TodayTask[], today: string): TodayTask[] {
  const tasks = byPriority(
    all.filter(
      (task) =>
        !task.archived &&
        (task.day === null ||
          task.day >= today ||
          !task.done ||
          // Подзадачи, сделанные в прошлые дни, нужны только для счёта у главного дела.
          task.parentId === null),
    ),
  );
  // Не localeCompare: он ставит знаки раньше цифр.
  const byText = (a: string, b: string) => Number(a > b) - Number(a < b);
  const doneToday = (task: TodayTask) => !task.done || task.day === today;
  if (list === "today") {
    // Просроченное — сверху, самое давнее первым.
    const since = (task: TodayTask) => overdueSince(task, today) ?? "9999";
    return tasks
      .filter((task) => doneToday(task) && placeOf(task) !== null && placeOf(task)! <= today)
      .toSorted((a, b) => byText(since(a), since(b)));
  }
  if (list === "all") {
    // Сегодня, потом по датам, без даты в конце.
    return tasks.toSorted((a, b) => byText(placeOf(a) ?? "9999", placeOf(b) ?? "9999"));
  }
  if (list === "inbox") {
    return tasks.filter((task) => placeOf(task) === null && task.listId === null);
  }
  if (list === "upcoming") {
    return tasks
      .filter((task) => doneToday(task) && placeOf(task) !== null && placeOf(task)! > today)
      .toSorted((a, b) => byText(placeOf(a)!, placeOf(b)!));
  }
  if (list.startsWith("tag:")) return tasks.filter((task) => task.tags.includes(list.slice(4)));
  return tasks.filter((task) => `list:${task.listId}` === list);
}

/** Сделанное уходит вниз, порядок внутри половин прежний. */
export const doneLast = (tasks: TodayTask[]) =>
  tasks.toSorted((a, b) => Number(a.done) - Number(b.done));

/**
 * Ставит подзадачи сразу под главным делом, если оба видны рядом. Открытая подзадача за сделанным
 * главным делом вниз не уходит, а встаёт сама по себе.
 */
export function nest(tasks: TodayTask[], sameDay: boolean): { task: TodayTask; nested: boolean }[] {
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const parentOf = (task: TodayTask) => {
    const parent = task.parentId ? byId.get(task.parentId) : undefined;
    if (!parent || (sameDay && parent.day !== task.day)) return null;
    return parent.done && !task.done ? null : parent.id;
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
  return [...new Set(open.flatMap((task) => task.tags))].toSorted((a, b) =>
    a.localeCompare(b, currentLocale()),
  );
}

/** Группы колонки, которые можно спрятать целиком. */
export type GroupKey = "group:lists" | "group:tags";
/** Свои списки целиком не прячут: иначе дела в них потерялись бы. Пустую группу — можно. */
export const canHideGroup = (key: GroupKey, { lists, folders }: TodayState) =>
  key !== "group:lists" || lists.length + folders.length === 0;
export const isGroupHidden = (key: GroupKey, state: TodayState) =>
  state.sidebar.show[key] === "never" && canHideGroup(key, state);

type Own = { key: TabKey; list: TaskList } | { key: TabKey; folder: ListFolder; lists: TaskList[] };

/** Вкладки в выбранном порядке. Списки и папки стоят вперемешку, списки папки внутри неё. */
export function tabsOf({ sidebar, lists, folders, tasks }: TodayState) {
  const { order } = sidebar;
  const sorted = inOrder(lists, ({ id }) => `list:${id}`, order);
  const own: Own[] = [
    ...sorted
      .filter(({ folderId }) => folderId === null)
      .map((list) => ({ key: `list:${list.id}` as const, list })),
    ...folders.map((folder) => ({
      key: `folder:${folder.id}` as const,
      folder,
      lists: sorted.filter(({ folderId }) => folderId === folder.id),
    })),
  ];
  return {
    builtIn: inOrder(BUILT_IN, ({ key }) => key, order),
    own: inOrder(own, ({ key }) => key, order),
    tags: inOrder(tagsOf(tasks), (tag) => `tag:${tag}`, order),
  };
}

/** Ключи всех вкладок подряд, как они стоят на экране. */
export function tabKeys(state: TodayState): string[] {
  const { builtIn, own, tags } = tabsOf(state);
  return [
    ...builtIn.map(({ key }) => key),
    ...own.flatMap((item) => [
      item.key,
      ...("lists" in item ? item.lists.map(({ id }) => `list:${id}`) : []),
    ]),
    ...tags.map((tag) => `tag:${tag}`),
  ];
}

export const openCount = (key: ListKey, { tasks, dayDate }: TodayState) =>
  tasksOf(key, tasks, dayDate).filter((task) => !task.done).length;

/** Описание вкладки: своё, а если его нет — обычное. */
export const tabNote = (key: TabKey, { sidebar }: TodayState): string =>
  sidebar.notes[key] ?? BUILT_IN.find((tab) => tab.key === key)?.note ?? "";
