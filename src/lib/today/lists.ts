import "server-only";
import { readText } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { unwrap, type TodayContext } from "./context";

const MAX_LISTS = 30;

export function readListTitle(value: unknown): string {
  const title = readText(value, 60);
  if (!title) throw new RuleError("Напиши название", 422);
  return title;
}

export async function addList({ db, userId }: TodayContext, id: string | undefined, title: string) {
  const { count, error } = await db
    .from("task_lists")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) >= MAX_LISTS) throw new RuleError(`Не больше ${MAX_LISTS} списков`);
  unwrap(await db.from("task_lists").insert({ id, user_id: userId, title }));
}

export async function renameList({ db, userId }: TodayContext, id: string, title: string) {
  unwrap(await db.from("task_lists").update({ title }).match({ id, user_id: userId }));
}

/** Дела остаются: они просто выходят из списка. */
export async function deleteList({ db, userId }: TodayContext, id: string) {
  unwrap(await db.from("task_lists").delete().match({ id, user_id: userId }));
}
