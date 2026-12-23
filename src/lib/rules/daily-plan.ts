import { plural, t } from "@/lib/i18n";
import type { TodayTask } from "@/lib/today/types";

/** Сколько задач назвать: больше на экране блокировки не видно. */
const NAMED = 4;

type Task = Pick<
  TodayTask,
  "title" | "day" | "time" | "priority" | "done" | "archived" | "parentId"
>;

/** Утреннее сообщение: что просрочено и что на сегодня, сначала со временем и важное. Пусто — null. */
export function dailyPlan(tasks: Task[], today: string): { title: string; body: string } | null {
  const open = tasks.filter(
    (task) => !task.done && !task.archived && !task.parentId && task.day !== null,
  );
  const late = open.filter(({ day }) => day! < today);
  const now = open
    .filter(({ day }) => day === today)
    .toSorted(
      (a, b) =>
        (a.time ?? "99").localeCompare(b.time ?? "99") || (b.priority ?? 0) - (a.priority ?? 0),
    );
  if (late.length + now.length === 0) return null;
  const name = ({ title, time }: Task) => (time ? `${time} ${title}` : title);
  const block = (list: Task[]) => [
    ...list.slice(0, NAMED).map((task) => `• ${name(task)}`),
    ...(list.length > NAMED ? [t("и ещё {0}", list.length - NAMED)] : []),
  ];
  const lines = [
    ...block(now),
    ...(late.length > 0
      ? [t("Просрочено: {0}", late.length), ...late.slice(0, 2).map(({ title }) => `• ${title}`)]
      : []),
  ];
  return {
    title:
      now.length > 0
        ? t("На сегодня {0}", plural(now.length, "задача|задачи|задач"))
        : t("На сегодня задач нет"),
    body: lines.join("\n"),
  };
}
