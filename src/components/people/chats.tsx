"use client";

import Link from "next/link";
import { Avatar } from "@/components/account/avatar";
import type { Chat } from "@/lib/people/types";
import { Loading, PeoplePage } from "./people-page";
import { useRemote } from "./remote";
import { useWhen } from "./when";

export function Chats() {
  const { data, error } = useRemote<Chat[]>("/api/chats", 15_000);
  const when = useWhen();

  return (
    <PeoplePage>
      {!data && <Loading error={error} />}
      {data?.length === 0 && (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-muted">Сообщений пока нет</p>
          <Link href="/people/find" className="btn">
            Найти человека
          </Link>
        </div>
      )}
      {data && data.length > 0 && (
        <ul className="card p-2">
          {data.map(({ peer, text, shared, mine, createdAt, unread }) => (
            <li key={peer.id}>
              <Link
                href={`/people/chats/${peer.id}`}
                className="flex items-center gap-3 rounded-control px-3 py-3 transition-colors hover:bg-white/5"
              >
                <Avatar person={peer} className="size-11 text-xl" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-bold">{peer.name}</span>
                    <time dateTime={createdAt} className="shrink-0 text-xs text-muted">
                      {when(createdAt)}
                    </time>
                  </span>
                  <span className="mt-0.5 flex items-center justify-between gap-3">
                    <span className={`min-w-0 truncate text-sm ${unread > 0 ? "" : "text-muted"}`}>
                      {mine && "Ты: "}
                      {text || (shared && "Карточка")}
                    </span>
                    {unread > 0 && (
                      <span
                        aria-label={`Непрочитанных: ${unread}`}
                        className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-background tabular-nums"
                      >
                        {unread}
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PeoplePage>
  );
}
