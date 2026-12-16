import "server-only";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/database.types";
import { unwrap } from "@/lib/today/context";
import type { Chat, Comment, Message, Post, Profile, ReportKind, Share } from "./types";

const REFUSALS: Record<string, [message: string, status: number]> = {
  name: ["Сначала укажи имя в аккаунте", 409],
  often: ["Слишком часто. Попробуй позже", 429],
  strangers: ["Сегодня больше нельзя писать новым людям", 429],
  missing: ["Этого уже нет", 404],
};

/** Отказ базы превращает в понятный ответ. */
function assertAccepted(status: string | null) {
  const refusal = status && REFUSALS[status];
  if (refusal) throw new RuleError(...refusal);
}

const author = (row: { author_id: string; author_name: string; author_emoji: string | null }) => ({
  id: row.author_id,
  name: row.author_name,
  emoji: row.author_emoji,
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
  return (
    unwrap(
      await createAdminClient().rpc("people", { p_viewer: viewer, p_query: query, p_person: id }),
    ) ?? []
  );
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
}

export async function listChats(viewer: string): Promise<Chat[]> {
  const rows = unwrap(await createAdminClient().rpc("conversations", { p_viewer: viewer }));
  return (rows ?? []).map((row) => ({
    peer: { id: row.peer_id, name: row.peer_name, emoji: row.peer_emoji },
    text: row.text,
    shared: row.shared,
    mine: row.mine,
    createdAt: row.created_at,
    unread: row.unread,
  }));
}

export async function countUnread(viewer: string): Promise<number> {
  return unwrap(await createAdminClient().rpc("unread_messages", { p_viewer: viewer })) ?? 0;
}

export async function listMessages(viewer: string, peer: string): Promise<Message[]> {
  const rows = unwrap(
    await createAdminClient().rpc("messages_with", { p_viewer: viewer, p_peer: peer }),
  );
  return (rows ?? []).map(({ created_at, share, ...row }) => ({
    ...row,
    share: share as Share | null,
    createdAt: created_at,
  }));
}

/** Возвращает true, если собеседника пора уведомить: непрочитанных от тебя ещё не было. */
export async function sendMessage(
  userId: string,
  peer: string,
  id: string,
  text: string,
  share: Share | null,
): Promise<boolean> {
  if (!text && !share) throw new RuleError("Напиши что-нибудь", 422);
  const status = unwrap(
    await createAdminClient().rpc("send_message", {
      p_user: userId,
      p_recipient: peer,
      p_id: id,
      p_text: text,
      p_share: share as Json,
    }),
  );
  if (status === "missing") throw new RuleError("Написать этому человеку нельзя", 403);
  assertAccepted(status);
  return status === "first";
}

export async function markRead(userId: string, peer: string) {
  unwrap(
    await createAdminClient()
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .match({ recipient_id: userId, user_id: peer })
      .is("read_at", null),
  );
}

/** Своё сообщение исчезает у обоих. */
export async function deleteMessage(userId: string, id: string) {
  unwrap(await createAdminClient().from("messages").delete().match({ id, user_id: userId }));
}

export async function report(userId: string, kind: ReportKind, id: string) {
  assertAccepted(
    unwrap(
      await createAdminClient().rpc("report_content", { p_user: userId, p_kind: kind, p_id: id }),
    ),
  );
}
