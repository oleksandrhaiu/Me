import { t } from "@/lib/i18n";
import "server-only";
import { readLink, readText } from "@/lib/api";
import { type ListColor, readListColor } from "@/lib/rules/list-color";
import { RuleError } from "@/lib/rules/error";
import { unwrap, type TodayContext } from "./context";

const MAX_LISTS = 50;

interface Folder {
  title: string;
  color: ListColor | null;
}

interface List extends Folder {
  folder_id: string | null;
}

export function readFolder(body: Record<string, unknown>): Folder {
  const title = readText(body.title, 60);
  if (!title) throw new RuleError(t("Напиши название"), 422);
  return { title, color: readListColor(body.color) };
}

export function readList(body: Record<string, unknown>): List {
  return { ...readFolder(body), folder_id: readLink(body.folderId) ?? null };
}

async function assertRoom(
  { db, userId }: TodayContext,
  table: "task_lists" | "list_folders",
  message: string,
) {
  const { count, error } = await db
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) >= MAX_LISTS) throw new RuleError(message);
}

/** Чужую папку подставить нельзя. */
async function assertFolder({ db, userId }: TodayContext, id: string | null) {
  if (id === null) return;
  const folder = unwrap(
    await db.from("list_folders").select("id").match({ id, user_id: userId }).maybeSingle(),
  );
  if (!folder) throw new RuleError(t("Папка не найдена"), 404);
}

export async function addList(context: TodayContext, id: string | undefined, list: List) {
  await Promise.all([
    assertRoom(context, "task_lists", t("Не больше {0} списков", MAX_LISTS)),
    assertFolder(context, list.folder_id),
  ]);
  unwrap(await context.db.from("task_lists").insert({ id, user_id: context.userId, ...list }));
}

export async function updateList(context: TodayContext, id: string, list: List) {
  await assertFolder(context, list.folder_id);
  unwrap(await context.db.from("task_lists").update(list).match({ id, user_id: context.userId }));
}

/** Копия списка с открытыми делами. Дата у копий не ставится, чтобы день не удвоился. */
export async function duplicateList(context: TodayContext, source: string, id: string) {
  const { db, userId } = context;
  const [listResult, tasksResult] = await Promise.all([
    db
      .from("task_lists")
      .select("title, color, folder_id")
      .match({ id: source, user_id: userId })
      .maybeSingle(),
    db
      .from("focus_tasks")
      .select("id, title, difficulty, priority, note, plan, tags, parent_id")
      .match({ user_id: userId, list_id: source, status: "open" })
      .is("archived_at", null)
      .order("created_at"),
  ]);
  const list = unwrap(listResult);
  if (!list) throw new RuleError(t("Список не найден"), 404);
  await addList(context, id, {
    ...list,
    color: readListColor(list.color),
    title: t("{0}, копия", list.title.slice(0, 52)),
  });
  const tasks = unwrap(tasksResult) ?? [];
  if (tasks.length === 0) return;
  const ids = new Map(tasks.map((task) => [task.id, crypto.randomUUID()]));
  unwrap(
    await db.from("focus_tasks").insert(
      tasks.map((task) => ({
        ...task,
        id: ids.get(task.id),
        user_id: userId,
        day_date: null,
        list_id: id,
        parent_id: ids.get(task.parent_id ?? "") ?? null,
      })),
    ),
  );
}

/** Дела остаются: они просто выходят из списка. */
export async function deleteList({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("task_lists").delete().match({ id, user_id: userId }));
}

export async function addFolder(context: TodayContext, id: string | undefined, folder: Folder) {
  await assertRoom(context, "list_folders", t("Не больше {0} папок", MAX_LISTS));
  unwrap(await context.db.from("list_folders").insert({ id, user_id: context.userId, ...folder }));
}

export async function updateFolder({ db, userId }: TodayContext, id: string, folder: Folder) {
  unwrap(await db.from("list_folders").update(folder).match({ id, user_id: userId }));
}

/** Списки остаются без папки. */
export async function deleteFolder({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("list_folders").delete().match({ id, user_id: userId }));
}
