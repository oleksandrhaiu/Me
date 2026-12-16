"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Avatar } from "@/components/account/avatar";
import type { Profile } from "@/lib/people/types";
import { Empty, Loading, PeoplePage } from "./people-page";
import { useRemote } from "./remote";

export function FindPeople() {
  const [query, setQuery] = useState("");
  const text = useDeferredValue(query.trim());
  const { data, error } = useRemote<Profile[]>(`/api/people?q=${encodeURIComponent(text)}`);

  return (
    <PeoplePage>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Найти по имени"
        placeholder="Найти по имени"
        maxLength={40}
        className="field"
      />
      {!data && <Loading error={error} />}
      {data?.length === 0 && <Empty>{text ? "Никого не нашлось" : "Пока здесь только ты"}</Empty>}
      {data && data.length > 0 && (
        <ul className="card p-2">
          {data.map((person) => (
            <li key={person.id}>
              <Link
                href={`/people/${person.id}`}
                className="flex items-center gap-3 rounded-control px-3 py-3 transition-colors hover:bg-white/5"
              >
                <Avatar person={person} className="size-11 text-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{person.name}</span>
                  {person.bio && (
                    <span className="mt-0.5 block truncate text-sm text-muted">{person.bio}</span>
                  )}
                </span>
                {person.blocked && <span className="text-sm text-muted">В блоке</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PeoplePage>
  );
}
