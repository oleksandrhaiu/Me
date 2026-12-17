"use client";

import Link from "next/link";
import { useDeferredValue, useState, type ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import type { Friend, Person, Profile } from "@/lib/people/types";
import { FriendButton } from "./friend-button";
import { Empty, Loading, PeoplePage } from "./people-page";
import { useRemote } from "./remote";

/** Друзья и заявки, а если начать писать имя — поиск по всем. */
export function FindPeople() {
  const [query, setQuery] = useState("");
  const text = useDeferredValue(query.trim());
  const friends = useRemote<Friend[]>("/api/friends", 60_000);
  const found = useRemote<Profile[]>(`/api/people?q=${encodeURIComponent(text)}`);
  const { data, error } = text ? found : friends;
  const groups = [
    { title: "Хотят дружить", people: friends.data?.filter(({ friend }) => friend === "received") },
    { title: "Друзья", people: friends.data?.filter(({ friend }) => friend === "friends") },
    { title: "Ждём ответа", people: friends.data?.filter(({ friend }) => friend === "sent") },
  ];

  const refresh = async () => {
    await Promise.all([friends.reload(), found.reload()]);
  };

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
      {text ? (
        <>
          {found.data?.length === 0 && <Empty>Никого не нашлось</Empty>}
          <ul>
            {found.data?.map((person) => (
              <Row key={person.id} person={person} text={person.bio}>
                {person.blocked ? (
                  <span className="text-sm text-muted">В блоке</span>
                ) : (
                  <FriendButton id={person.id} status={person.friend} onChange={refresh} />
                )}
              </Row>
            ))}
          </ul>
        </>
      ) : (
        <>
          {friends.data?.length === 0 && <Empty>Найди знакомых по имени</Empty>}
          {groups.map(
            ({ title, people }) =>
              people &&
              people.length > 0 && (
                <section key={title} aria-label={title}>
                  <h2 className="pb-1 text-sm font-bold text-muted">{title}</h2>
                  <ul>
                    {people.map((person) => (
                      <Row key={person.id} person={person}>
                        {person.friend !== "friends" && (
                          <FriendButton id={person.id} status={person.friend} onChange={refresh} />
                        )}
                      </Row>
                    ))}
                  </ul>
                </section>
              ),
          )}
        </>
      )}
    </PeoplePage>
  );
}

function Row({
  person,
  text,
  children,
}: {
  person: Person;
  text?: string | null;
  children: ReactNode;
}) {
  return (
    <li className="-mx-3 flex items-center gap-3 rounded-control px-3 transition-colors hover:bg-white/5">
      <Link href={`/people/${person.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3">
        <Avatar person={person} className="size-11 text-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{person.name}</span>
          {text && <span className="block truncate text-sm text-muted">{text}</span>}
        </span>
      </Link>
      {children}
    </li>
  );
}
