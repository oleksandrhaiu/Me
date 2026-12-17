import "server-only";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/today/context";
import type {
  Comment,
  Friend,
  FriendStatus,
  Post,
  Profile,
  Rating,
  ReportKind,
  Share,
} from "./types";

const REFUSALS: Record<string, [message: string, status: number]> = {
  name: ["Сначала укажи имя в аккаунте", 409],
  often: ["Слишком часто. Попробуй позже", 429],
  missing: ["Этого уже нет", 404],
};

/** Отказ базы превращает в понятный ответ. */
function assertAccepted(status: string | null) {
  const refusal = status && REFUSALS[status];
  if (refusal) throw new RuleError(...refusal);
}

const author = (row: {
  author_id: string;
  author_name: string;
  author_emoji: string | null;
  author_photo: string | null;
}) => ({
  id: row.author_id,
  name: row.author_name,
  emoji: row.author_emoji,
  photo: row.author_photo,
});

export async function listPosts(
  viewer: string,
  { before, person, post }: { before?: string; person?: string; post?: string } = {},
): Promise<Post[]> {
  const rows = unwrap(
    await createAdminClient().rpc("feed", {
      p_viewer: viewer,
      p_before: before,
      p_author: person,
      p_post: post,
    }),
  );
  return (rows ?? []).map((row) => ({
    id: row.id,
    author: author(row),
    text: row.text,
    share: row.share as Share | null,
    createdAt: row.created_at,
    hidden: row.hidden,
    likes: row.likes,
    liked: row.liked,
    comments: row.comments,
  }));
}

export async function addPost(userId: string, id: string, text: string, share: Share | null) {
  if (!text && !share) throw new RuleError("Напиши что-нибудь", 422);
  assertAccepted(
    unwrap(
      await createAdminClient().rpc("add_post", {
        p_user: userId,
        p_id: id,
        p_text: text,
        p_share: share as Json,
      }),
    ),
  );
}

export async function deletePost(userId: string, id: string) {
  unwrap(await createAdminClient().from("posts").delete().match({ id, user_id: userId }));
}

export async function likePost(userId: string, id: string, liked: boolean) {
  const likes = createAdminClient().from("post_likes");
  if (!liked) {
    unwrap(await likes.delete().match({ post_id: id, user_id: userId }));
    return;
  }
  if ((await listPosts(userId, { post: id })).length === 0) assertAccepted("missing");
  unwrap(await likes.upsert({ post_id: id, user_id: userId }, { ignoreDuplicates: true }));
}

export async function listComments(viewer: string, post: string): Promise<Comment[]> {
  const rows = unwrap(
    await createAdminClient().rpc("comments_of", { p_viewer: viewer, p_post: post }),
  );
  return (rows ?? []).map((row) => ({
    id: row.id,
    author: author(row),
    text: row.text,
    createdAt: row.created_at,
  }));
}

export async function addComment(userId: string, post: string, id: string, text: string) {
  if (!text) throw new RuleError("Напиши что-нибудь", 422);
  assertAccepted(
    unwrap(
      await createAdminClient().rpc("add_comment", {
        p_user: userId,
        p_post: post,
        p_id: id,
        p_text: text,
      }),
    ),
  );
}

/** Удалить комментарий может тот, кто его написал, и автор записи. */
export async function deleteComment(userId: string, id: string) {
  const db = createAdminClient();
  const comment = unwrap(
    await db.from("post_comments").select("user_id, posts(user_id)").eq("id", id).maybeSingle(),
  );
  if (!comment) return;
  if (comment.user_id !== userId && comment.posts?.user_id !== userId) {
    throw new RuleError("Нет доступа", 403);
  }
  unwrap(await db.from("post_comments").delete().eq("id", id));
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
  if (!person) throw new RuleError("Человек не найден", 404);
  return person;
}

export async function setBlocked(userId: string, id: string, blocked: boolean) {
  const blocks = createAdminClient().from("blocks");
  const key = { user_id: userId, blocked_id: id };
  if (!blocked) {
    unwrap(await blocks.delete().match(key));
    return;
  }
  if (id === userId) throw new RuleError("Себя заблокировать нельзя", 422);
  await getPerson(userId, id);
  unwrap(await blocks.upsert(key, { ignoreDuplicates: true }));
  await removeFriend(userId, id);
}

/** Таблица и живые стрики. Здесь только те, кто сам включил участие. */
export async function getRating(
  viewer: string,
  { days, friends }: { days?: number; friends: boolean },
): Promise<Rating> {
  const db = createAdminClient();
  const [profile, rows, streaks] = await Promise.all([
    db.from("profiles").select("in_rating").eq("user_id", viewer).maybeSingle(),
    db.rpc("rating", { p_viewer: viewer, p_days: days, p_friends: friends }),
    db.rpc("streak_feed", { p_viewer: viewer }),
  ]);
  return {
    joined: unwrap(profile)?.in_rating ?? false,
    rows: unwrap(rows) ?? [],
    streaks: (unwrap(streaks) ?? []).map((item) => ({ ...item, kind: item.kind as "slots" })),
  };
}

export async function joinRating(userId: string, on: boolean) {
  unwrap(
    await createAdminClient().from("profiles").update({ in_rating: on }).eq("user_id", userId),
  );
}

export async function listFriends(viewer: string): Promise<Friend[]> {
  const rows = unwrap(await createAdminClient().rpc("friends_of", { p_viewer: viewer }));
  return (rows ?? []).map((row) => ({ ...row, friend: row.friend as FriendStatus }));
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

export async function report(userId: string, kind: ReportKind, id: string) {
  assertAccepted(
    unwrap(
      await createAdminClient().rpc("report_content", { p_user: userId, p_kind: kind, p_id: id }),
    ),
  );
}
