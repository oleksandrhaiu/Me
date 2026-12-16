"use client";

import { useState } from "react";
import { useToday } from "@/components/today/today-provider";
import type { Post } from "@/lib/people/types";
import { Composer } from "./composer";
import { Empty, Loading, PeoplePage } from "./people-page";
import { PostCard } from "./post-card";
import { request, useRemote } from "./remote";
import { ShareMenu } from "./share-menu";

const PAGE = 20;

/** Записи всех или одного человека, новые сверху. */
export function Posts({ me, person }: { me: string; person?: string }) {
  const { showToast } = useToday();
  const path = `/api/posts${person ? `?person=${person}` : ""}`;
  const [older, setOlder] = useState<Post[]>([]);
  const [ended, setEnded] = useState(false);
  const [pending, setPending] = useState(false);
  const [removed, setRemoved] = useState<string[]>([]);
  // С открытыми старыми записями ленту не двигаем: между страницами появились бы дыры.
  const { data, error } = useRemote<Post[]>(path, older.length > 0 ? 0 : 60_000);
  if (!data) return <Loading error={error} />;

  const known = new Set(data.map(({ id }) => id));
  const posts = [...data, ...older.filter(({ id }) => !known.has(id))].filter(
    ({ id }) => !removed.includes(id),
  );

  async function more() {
    setPending(true);
    const before = encodeURIComponent((older.at(-1) ?? data!.at(-1))!.createdAt);
    const result = await request<Post[]>("GET", `${path}${person ? "&" : "?"}before=${before}`);
    setPending(false);
    if (result.error !== null) {
      return showToast({ id: "feed", title: result.error, tone: "error" });
    }
    setOlder((current) => [...current, ...result.data]);
    setEnded(result.data.length < PAGE);
  }

  async function remove(id: string) {
    setRemoved((current) => [...current, id]);
    const result = await request("DELETE", `/api/posts/${id}`);
    if (result.error === null) return;
    setRemoved((current) => current.filter((item) => item !== id));
    showToast({ id: "feed", title: result.error, tone: "error" });
  }

  return (
    <>
      {posts.length === 0 && <Empty>{person ? "Записей пока нет" : "Здесь пока пусто. Напиши первым"}</Empty>}
      {posts.map((post) => (
        <PostCard key={post.id} post={post} me={me} onDelete={() => void remove(post.id)} />
      ))}
      {data.length === PAGE && !ended && (
        <button type="button" disabled={pending} onClick={more} className="btn self-center">
          {pending ? "Загружаем…" : "Показать ещё"}
        </button>
      )}
    </>
  );
}

export function Feed({ me }: { me: string }) {
  const { reload } = useRemote<Post[]>("/api/posts");

  async function publish(text: string) {
    const { error } = await request("POST", "/api/posts", { id: crypto.randomUUID(), text });
    if (!error) await reload();
    return error;
  }

  return (
    <PeoplePage>
      <div className="card p-3">
        <Composer label="Что нового?" maxLength={2000} onSend={publish}>
          <div className="pb-1.5">
            <ShareMenu />
          </div>
        </Composer>
      </div>
      <Posts me={me} />
    </PeoplePage>
  );
}
