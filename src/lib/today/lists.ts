import "server-only";
import { readLink, readText } from "@/lib/api";
import { readEmoji } from "@/lib/rules/emoji";
import { RuleError } from "@/lib/rules/error";
import { unwrap, type TodayContext } from "./context";

const MAX_LISTS = 50;

interface Folder {
  title: string;
  emoji: string | null;
}

interface List extends Folder {
  folder_id: string | null;
}

export function readFolder(body: Record<string, unknown>): Folder {
  const title = readText(body.title, 60);
  if (!title) throw new RuleError("Напиши название", 422);
  return { title, emoji: readEmoji(body.emoji) };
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
  if (!folder) throw new RuleError("Папка не найдена", 404);
}

export async function addList(context: TodayContext, id: string | undefined, list: List) {
  await Promise.all([
    assertRoom(context, "task_lists", `Не больше ${MAX_LISTS} списков`),
    assertFolder(context, list.folder_id),
  ]);
  unwrap(await context.db.from("task_lists").insert({ id, user_id: context.userId, ...list }));
}

export async function updateList(context: TodayContext, id: string, list: List) {
  await assertFolder(context, list.folder_id);
  unwrap(
    await context.db.from("task_lists").update(list).match({ id, user_id: context.userId }),
  );
}

/** Дела остаются: они просто выходят из списка. */
export async function deleteList({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("task_lists").delete().match({ id, user_id: userId }));
}

export async function addFolder(context: TodayContext, id: string | undefined, folder: Folder) {
  await assertRoom(context, "list_folders", `Не больше ${MAX_LISTS} папок`);
  unwrap(await context.db.from("list_folders").insert({ id, user_id: context.userId, ...folder }));
}

export async function updateFolder({ db, userId }: TodayContext, id: string, folder: Folder) {
  unwrap(await db.from("list_folders").update(folder).match({ id, user_id: userId }));
}

/** Списки остаются без папки. */
export async function deleteFolder({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("list_folders").delete().match({ id, user_id: userId }));
}
