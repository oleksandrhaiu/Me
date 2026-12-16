"use client";

import { useRemote } from "./remote";

export const UNREAD = "/api/chats/unread";

export function Unread({ className = "" }: { className?: string }) {
  const { data } = useRemote<{ count: number }>(UNREAD, 30_000);
  if (!data?.count) return null;
  return (
    <span
      aria-label={`Непрочитанных: ${data.count}`}
      className={`grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-[0.6875rem] leading-none font-bold text-background tabular-nums ${className}`}
    >
      {data.count > 99 ? "99+" : data.count}
    </span>
  );
}
