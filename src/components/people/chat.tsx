"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { Icon, ICONS } from "@/components/icon";
import { useToday } from "@/components/today/today-provider";
import type { Message, Profile } from "@/lib/people/types";
import { Composer } from "./composer";
import { MoreMenu } from "./more-menu";
import { Loading } from "./people-page";
import { reload as reloadPath, request, useRemote } from "./remote";
import { ShareCard } from "./share-card";
import { UNREAD } from "./unread";
import { useWhen } from "./when";

const POLL_MS = 4000;

export function ChatScreen({ id }: { id: string }) {
  const { showToast, now } = useToday();
  const when = useWhen();
  const path = `/api/chats/${id}`;
  const { data, error, reload } = useRemote<{ peer: Profile; messages: Message[] }>(path, POLL_MS);
  const [sending, setSending] = useState<Message[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);

  const known = new Set(data?.messages.map((message) => message.id));
  const messages = [
    ...(data?.messages ?? []),
    ...sending.filter((message) => !known.has(message.id)),
  ].filter((message) => !removed.includes(message.id));
  const last = messages.at(-1)?.id;
  const lastUnread = data?.messages.findLast(({ mine, read }) => !mine && !read)?.id;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [last]);

  useEffect(() => {
    if (!lastUnread) return;
    void request("PATCH", path).then(() => reloadPath(UNREAD));
  }, [lastUnread, path]);

  async function send(text: string) {
    const message: Message = {
      id: crypto.randomUUID(),
      mine: true,
      text,
      share: null,
      createdAt: new Date(now()).toISOString(),
      read: false,
    };
    setSending((current) => [...current, message]);
    const result = await request("POST", path, { id: message.id, text });
    if (result.error === null) await reload();
    setSending((current) => current.filter((item) => item !== message));
    return result.error;
  }

  async function remove(messageId: string) {
    setRemoved((current) => [...current, messageId]);
    const result = await request("DELETE", `/api/messages/${messageId}`);
    if (result.error === null) return;
    setRemoved((current) => current.filter((item) => item !== messageId));
    showToast({ id: "message", title: result.error, tone: "error" });
  }

  return (
    <div className="pane max-md:-mb-7 md:h-full">
      <div className="flex min-h-[calc(100dvh-4.25rem)] flex-col md:min-h-full">
        <header className="sticky top-0 z-10 border-b border-white/5 bg-pane px-4 py-3 md:px-8">
          <div className="mx-auto flex max-w-3xl items-center gap-2">
            <Link
              href="/people/chats"
              aria-label="К сообщениям"
              className="-ml-2 grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:text-foreground"
            >
              <Icon path={ICONS.back} className="size-5" />
            </Link>
            {data && (
              <Link href={`/people/${id}`} className="flex min-w-0 items-center gap-3">
                <Avatar person={data.peer} className="size-9 text-lg" />
                <h1 className="truncate text-lg font-bold">{data.peer.name}</h1>
              </Link>
            )}
          </div>
        </header>
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-end gap-2 px-4 py-5">
          {!data && <Loading error={error} />}
          {data && messages.length === 0 && !data.peer.blocked && (
            <p className="m-auto text-muted">Напиши первым</p>
          )}
          {messages.map((message) => (
            <div
              key={message.id}
              className={`group/message flex items-center gap-1 ${message.mine ? "flex-row-reverse" : ""}`}
            >
              <div
                className={`flex max-w-[80%] flex-col gap-2 rounded-card px-4 py-2.5 ${
                  message.mine ? "bg-primary/25" : "bg-white/7"
                } ${sending.includes(message) ? "opacity-60" : ""}`}
              >
                {message.share && (
                  <ShareCard
                    share={message.share}
                    source={message.mine ? undefined : { kind: "message", id: message.id }}
                  />
                )}
                {message.text && <p className="break-words whitespace-pre-line">{message.text}</p>}
                <p className="self-end text-xs text-muted">
                  <time dateTime={message.createdAt}>{when(message.createdAt)}</time>
                  {message.mine && message.read && " · прочитано"}
                </p>
              </div>
              <div className="transition-opacity group-focus-within/message:opacity-100 group-hover/message:opacity-100 md:opacity-0">
                <MoreMenu
                  kind="message"
                  id={message.id}
                  onDelete={message.mine ? () => void remove(message.id) : undefined}
                />
              </div>
            </div>
          ))}
          <div ref={end} className="scroll-mb-40" />
        </div>
        <div className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] border-t border-white/5 bg-pane px-4 py-3 md:bottom-0 md:px-8 md:py-4">
          <div className="mx-auto max-w-3xl">
            {data?.peer.blocked ? (
              <p className="py-2 text-center text-muted">Человек в блоке</p>
            ) : (
              <Composer label="Сообщение" maxLength={2000} onSend={send} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
