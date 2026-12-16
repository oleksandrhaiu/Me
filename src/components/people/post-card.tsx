"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { useToday } from "@/components/today/today-provider";
import type { Comment, Post } from "@/lib/people/types";
import { Composer } from "./composer";
import { MoreMenu } from "./more-menu";
import { request, useRemote } from "./remote";
import { ShareCard } from "./share-card";
import { useWhen } from "./when";

const ACTION =
  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-muted transition-colors hover:bg-white/7 hover:text-foreground";

export function PostCard({ post, me, onDelete }: { post: Post; me: string; onDelete: () => void }) {
  const { showToast } = useToday();
  const when = useWhen();
  // Отметка видна сразу, счётчик пересчитывается от ответа сервера.
  const [touched, setTouched] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  const [counted, setCounted] = useState({ from: post.comments, total: post.comments });
  const liked = touched ?? post.liked;
  // Свой счёт верен, пока с сервера не пришёл новый.
  const comments = counted.from === post.comments ? counted.total : post.comments;
  const likes = post.likes - Number(post.liked) + Number(liked);

  async function like() {
    setTouched(!liked);
    const { error } = await request(liked ? "DELETE" : "POST", `/api/posts/${post.id}/like`);
    if (!error) return;
    setTouched(liked);
    showToast({ id: "like", title: error, tone: "error" });
  }

  return (
    <article className="card flex flex-col gap-3 p-5 pb-3">
      <header className="flex items-center gap-3">
        <Link href={`/people/${post.author.id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar person={post.author} className="size-10 text-lg" />
          <span className="min-w-0">
            <span className="block truncate font-bold">{post.author.name}</span>
            <time dateTime={post.createdAt} className="block text-sm text-muted">
              {when(post.createdAt)}
            </time>
          </span>
        </Link>
        <MoreMenu kind="post" id={post.id} onDelete={post.author.id === me ? onDelete : undefined} />
      </header>
      {post.hidden && <p className="text-sm text-glow">Скрыто по жалобам, видишь только ты</p>}
      {post.text && <p className="break-words whitespace-pre-line">{post.text}</p>}
      {post.share && <ShareCard share={post.share} source={{ kind: "post", id: post.id }} />}
      <footer className="-mx-2 flex gap-1">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={`Поддержать: ${likes}`}
          onClick={like}
          className={`${ACTION} aria-pressed:text-glow`}
        >
          <span aria-hidden className={`transition ${liked ? "" : "opacity-60 grayscale"}`}>
            🔥
          </span>
          {likes > 0 && <span className="tabular-nums">{likes}</span>}
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={ACTION}>
          <span aria-hidden>💬</span>
          {comments > 0 ? (
            <span className="tabular-nums">{comments}</span>
          ) : (
            "Ответить"
          )}
        </button>
      </footer>
      {open && <Comments post={post} me={me} onCount={(total) => setCounted({ from: post.comments, total })} />}
    </article>
  );
}

function Comments({
  post,
  me,
  onCount,
}: {
  post: Post;
  me: string;
  onCount: (total: number) => void;
}) {
  const { showToast } = useToday();
  const when = useWhen();
  const path = `/api/posts/${post.id}/comments`;
  const { data, error, reload } = useRemote<Comment[]>(path, 15_000);
  const [removed, setRemoved] = useState<string[]>([]);

  const comments = (data ?? []).filter(({ id }) => !removed.includes(id));

  async function send(text: string) {
    const result = await request("POST", path, { id: crypto.randomUUID(), text });
    if (result.error === null) {
      onCount(comments.length + 1);
      await reload();
    }
    return result.error;
  }

  async function remove(id: string) {
    setRemoved((current) => [...current, id]);
    const result = await request("DELETE", `/api/comments/${id}`);
    if (result.error === null) return onCount(comments.length - 1);
    setRemoved((current) => current.filter((item) => item !== id));
    showToast({ id: "comment", title: result.error, tone: "error" });
  }

  return (
    <section aria-label="Комментарии" className="flex flex-col gap-3 border-t border-white/5 py-3">
      {error && !data && <p className="text-sm text-danger">{error}</p>}
      {!error && !data && <div aria-hidden className="skeleton h-10" />}
      {comments.map((comment) => (
          <div key={comment.id} className="flex items-start gap-3">
            <Avatar person={comment.author} className="mt-0.5 size-8 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <Link href={`/people/${comment.author.id}`} className="font-bold">
                  {comment.author.name}
                </Link>
                <time dateTime={comment.createdAt} className="text-xs text-muted">
                  {when(comment.createdAt)}
                </time>
              </p>
              <p className="mt-0.5 break-words whitespace-pre-line">{comment.text}</p>
            </div>
            <MoreMenu
              kind="comment"
              id={comment.id}
              onDelete={
                comment.author.id === me || post.author.id === me
                  ? () => void remove(comment.id)
                  : undefined
              }
            />
          </div>
        ))}
      <Composer label="Комментарий" maxLength={1000} onSend={send} />
    </section>
  );
}
