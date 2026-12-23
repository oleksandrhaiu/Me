import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { daysInRow, weekStart } from "@/lib/rules/progress";
import { hasPoints } from "@/lib/rules/prefs";
import { loadContext, unwrap, type TodayContext } from "@/lib/today/context";
import { loadDay } from "@/lib/today/day";
import type { Friend, FriendStatus, Person, Profile, Standing } from "./types";

const refusals = (): Record<string, [message: string, status: number]> => ({
  name: [t("Сначала укажи имя в аккаунте"), 409],
  often: [t("Слишком часто. Попробуй позже"), 429],
  missing: [t("Этого уже нет"), 404],
});

/** Отказ базы превращает в понятный ответ. */
function assertAccepted(status: string | null) {
  const refusal = status && refusals()[status];
  if (refusal) throw new RuleError(...refusal);
}

export async function findPeople(
  viewer: string,
  { query, id }: { query?: string; id?: string },
): Promise<Profile[]> {
  const rows = unwrap(
    await createAdminClient().rpc("people", { p_viewer: viewer, p_query: query, p_person: id }),
  );
  return (rows ?? []).map((row) => ({ ...row, friend: row.friend as FriendStatus }));
}

export async function getPerson(viewer: string, id: string): Promise<Profile> {
  const [person] = await findPeople(viewer, { id });
  if (!person) throw new RuleError(t("Человек не найден"), 404);
  return person;
}

export async function setBlocked(userId: string, id: string, blocked: boolean) {
  const blocks = createAdminClient().from("blocks");
  const key = { user_id: userId, blocked_id: id };
  if (!blocked) {
    unwrap(await blocks.delete().match(key));
    return;
  }
  if (id === userId) throw new RuleError(t("Себя заблокировать нельзя"), 422);
  await getPerson(userId, id);
  unwrap(await blocks.upsert(key, { ignoreDuplicates: true }));
  await removeFriend(userId, id);
}

export async function listFriends(viewer: string): Promise<Friend[]> {
  const rows = unwrap(await createAdminClient().rpc("friends_of", { p_viewer: viewer }));
  return (rows ?? []).map((row) => ({ ...row, friend: row.friend as FriendStatus }));
}

/** Очки выключены — считаем сделанные задачи. Горит и тот, кто сегодня только фокусился или отметил привычку. */
async function taskStanding(context: TodayContext): Promise<Omit<Standing, "me" | keyof Person>> {
  const { db, userId, dayDate, now } = context;
  const [day, done] = await Promise.all([
    loadDay(context, now),
    // Число — от всех, а строки база отдаёт до тысячи последних: на неделю и стрик хватает.
    db
      .from("focus_tasks")
      .select("day_date", { count: "exact" })
      .match({ user_id: userId, status: "done" })
      .is("archived_at", null)
      .lte("day_date", dayDate)
      .order("day_date", { ascending: false }),
  ]);
  const days = (unwrap(done) ?? []).map(({ day_date }) => day_date!);
  const monday = weekStart(dayDate);
  const today = days.filter((date) => date === dayDate).length;
  return {
    unit: "tasks",
    today,
    week: days.filter((date) => date >= monday).length,
    total: done.count ?? days.length,
    streak: daysInRow(days, dayDate),
    active: today > 0 || day.points.total > 0,
  };
}

/** Очки одного человека: закрытые дни и то, что набрано сегодня. */
async function standing(userId: string): Promise<Omit<Standing, "me" | keyof Person>> {
  const context = await loadContext(userId);
  if (!hasPoints(context.settings.points_mode)) return taskStanding(context);
  const [today, days, streak] = await Promise.all([
    loadDay(context, context.now),
    context.db
      .from("days")
      .select("day_date, points")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .order("day_date", { ascending: false }),
    context.db
      .from("streaks")
      .select("current")
      .match({ user_id: userId, kind: "slots" })
      .maybeSingle(),
  ]);
  const monday = weekStart(context.dayDate);
  const closed = unwrap(days) ?? [];
  const sum = (items: typeof closed) =>
    items.reduce((all, { points }) => all + points, today.points.total);
  return {
    unit: "points",
    active: today.points.total > 0,
    today: today.points.total,
    week: sum(closed.filter(({ day_date }) => day_date >= monday)),
    total: sum(closed),
    streak: unwrap(streak)?.current ?? 0,
  };
}

/**
 * Таблица «я и друзья». Очки, а у кого они выключены — число сделанных задач, видны только после того, как дружбу приняли оба. Кого
 * показывать, решает friends_of: блокировку она тоже учитывает.
 */
export async function getStandings(viewer: string): Promise<Standing[]> {
  const me = unwrap(
    await createAdminClient()
      .from("profiles")
      .select("id:user_id, name, emoji, photo")
      .eq("user_id", viewer)
      .single(),
  )!;
  const friends = (await listFriends(viewer)).filter(({ friend }) => friend === "friends");
  return Promise.all(
    [me, ...friends].map(async ({ id, name, emoji, photo }) => ({
      id,
      name,
      emoji,
      photo,
      me: id === viewer,
      ...(await standing(id)),
    })),
  );
}

export async function addFriend(userId: string, id: string) {
  assertAccepted(
    unwrap(await createAdminClient().rpc("add_friend", { p_user: userId, p_friend: id })),
  );
}

/** Убирает и дружбу, и заявку, чья бы она ни была. */
export async function removeFriend(userId: string, id: string) {
  const db = createAdminClient();
  unwrap(await db.from("friendships").delete().match({ user_id: userId, friend_id: id }));
  unwrap(await db.from("friendships").delete().match({ user_id: id, friend_id: userId }));
}
