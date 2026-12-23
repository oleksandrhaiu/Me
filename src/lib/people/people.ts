import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { daysInRow, weekStart } from "@/lib/rules/progress";
import { hasPoints } from "@/lib/rules/prefs";
import { visibleTo } from "@/lib/rules/privacy";
import { loadContext, unwrap } from "@/lib/today/context";
import { loadDay } from "@/lib/today/day";
import type { Friend, FriendStatus, Period, Person, Profile, Standing } from "./types";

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

/** Сколько раз за сегодня, неделю и всё время. База отдаёт до тысячи последних дней: на неделю и стрик хватает. */
function countDays(dates: string[], total: number | null, today: string): Record<Period, number> {
  const monday = weekStart(today);
  return {
    today: dates.filter((date) => date === today).length,
    week: dates.filter((date) => date >= monday).length,
    total: total ?? dates.length,
  };
}

/**
 * Задачи, привычки и очки одного человека: закрытые дни и сегодня. Что он скрыл, остаётся на сервере и ни на
 * что не влияет: ни на стрик, ни на огонь.
 */
async function standing(
  viewer: string,
  userId: string,
): Promise<Omit<Standing, "me" | keyof Person>> {
  const context = await loadContext(userId);
  const { db, dayDate, now, settings } = context;
  const shown = visibleTo(viewer, userId, settings.privacy);
  const scored = hasPoints(settings.points_mode) && shown.points;
  const [day, done, marks, days, streak] = await Promise.all([
    loadDay(context, now),
    db
      .from("focus_tasks")
      .select("day_date", { count: "exact" })
      .match({ user_id: userId, status: "done" })
      .is("archived_at", null)
      .lte("day_date", dayDate)
      .order("day_date", { ascending: false }),
    db
      .from("habit_logs")
      .select("day_date", { count: "exact" })
      .eq("user_id", userId)
      .lte("day_date", dayDate)
      .order("day_date", { ascending: false }),
    db
      .from("days")
      .select("day_date, points")
      .eq("user_id", userId)
      .not("closed_at", "is", null)
      .order("day_date", { ascending: false }),
    db.from("streaks").select("current").match({ user_id: userId, kind: "slots" }).maybeSingle(),
  ]);
  const monday = weekStart(dayDate);
  const taskDays = (unwrap(done) ?? []).map(({ day_date }) => day_date!);
  const habitDays = (unwrap(marks) ?? []).map(({ day_date }) => day_date);
  const tasks = shown.tasks ? countDays(taskDays, done.count, dayDate) : null;
  const habits = shown.habits ? countDays(habitDays, marks.count, dayDate) : null;
  const closed = unwrap(days) ?? [];
  const sum = (items: typeof closed) =>
    items.reduce((all, { points }) => all + points, day.points.total);
  return {
    tasks,
    habits,
    points: scored
      ? {
          today: day.points.total,
          week: sum(closed.filter(({ day_date }) => day_date >= monday)),
          total: sum(closed),
        }
      : null,
    active: Boolean(tasks?.today || habits?.today || (scored && day.points.total > 0)),
    streak: scored
      ? (unwrap(streak)?.current ?? 0)
      : tasks
        ? daysInRow(taskDays, dayDate)
        : habits
          ? daysInRow(habitDays, dayDate)
          : 0,
  };
}

/**
 * Таблица «я и друзья»: сделанные задачи, привычки и очки, если они включены. Видны только после того, как дружбу
 * приняли оба. Кого показывать, решает friends_of: блокировку она тоже учитывает.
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
      ...(await standing(viewer, id)),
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
