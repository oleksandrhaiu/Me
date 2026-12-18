"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { useDeferredValue, useState, type ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import { Segments } from "@/components/segments";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import type { Friend, Person, Profile, Standing } from "@/lib/people/types";
import { FriendButton } from "./friend-button";
import { Empty, Loading } from "./people-page";
import { useRemote } from "./remote";
import { formatDays } from "./streak";

const PERIODS = [
  {
    key: "today",
    get label() {
      return t("Сегодня");
    },
  },
  {
    key: "week",
    get label() {
      return t("Неделя");
    },
  },
  {
    key: "total",
    get label() {
      return t("Всё время");
    },
  },
] as const;

/** Друзья: таблица по очкам, заявки и поиск по имени. */
export function Friends() {
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("today");
  const text = useDeferredValue(query.trim());
  const friends = useRemote<{ people: Friend[]; table: Standing[] }>("/api/friends");
  const found = useRemote<Profile[]>(`/api/people?q=${encodeURIComponent(text)}`);
  const people = friends.data?.people ?? [];
  const requests = people.filter(({ friend }) => friend !== "friends");
  const table = (friends.data?.table ?? []).toSorted(
    (a, b) => b[period] - a[period] || a.name.localeCompare(b.name),
  );

  const refresh = async () => {
    await Promise.all([friends.reload(), found.reload()]);
  };

  return (
    <Screen title={t("Друзья")} head={<MeTabs />}>
      <div className="flex max-w-2xl flex-col gap-8">
        <div className="flex flex-col gap-2">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("Найти друга по имени")}
            placeholder={t("Найти друга по имени")}
            maxLength={40}
            className="field"
          />
          <p className="px-1 text-sm text-muted">{t("Друзья видят очки и стрик друг друга")}</p>
        </div>

        {text ? (
          <>
            {!found.data && <Loading error={found.error} />}
            {found.data?.length === 0 && <Empty>{t("Никого не нашлось")}</Empty>}
            <ul>
              {found.data?.map((person) => (
                <Row key={person.id} person={person} text={person.bio}>
                  {person.blocked ? (
                    <span className="text-sm text-muted">{t("В блоке")}</span>
                  ) : (
                    <FriendButton id={person.id} status={person.friend} onChange={refresh} />
                  )}
                </Row>
              ))}
            </ul>
          </>
        ) : (
          <>
            {!friends.data && <Loading error={friends.error} />}
            {requests.length > 0 && (
              <section aria-label={t("Заявки")}>
                <h2 className="pb-1 font-bold">{t("Заявки")}</h2>
                <ul>
                  {requests.map((person) => (
                    <Row
                      key={person.id}
                      person={person}
                      text={person.friend === "received" ? t("Хочет дружить") : t("Ждём ответа")}
                    >
                      <FriendButton id={person.id} status={person.friend} onChange={refresh} />
                    </Row>
                  ))}
                </ul>
              </section>
            )}
            {table.length > 0 && (
              <section aria-label={t("Таблица")} className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-bold">{t("Очки")}</h2>
                  <Segments
                    label={t("Период")}
                    options={PERIODS}
                    value={period}
                    onChange={setPeriod}
                  />
                </div>
                <ol>
                  {table.map((person) => {
                    // У равных очков одно место.
                    const place = table.findIndex((item) => item[period] === person[period]) + 1;
                    return (
                      <Row
                        key={person.id}
                        person={person}
                        mine={person.me}
                        text={[
                          period === "today"
                            ? t("за неделю {0}", person.week)
                            : t("сегодня {0}", person.today),
                          person.streak > 0 && t("{0} подряд", formatDays(person.streak)),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        before={
                          <span
                            className={`w-6 shrink-0 text-center text-lg font-extrabold tabular-nums ${place === 1 ? "text-amber" : "text-muted"}`}
                          >
                            {place}
                          </span>
                        }
                      >
                        <span className="text-xl font-extrabold tabular-nums">
                          {person[period]}
                        </span>
                      </Row>
                    );
                  })}
                </ol>
                {table.length === 1 && (
                  <p className="py-4 text-center text-muted">
                    {t("Найди друга по имени и позови сюда")}
                  </p>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Screen>
  );
}

function Row({
  person,
  text,
  before,
  mine = false,
  children,
}: {
  person: Person;
  text?: string | null;
  before?: ReactNode;
  mine?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={`row-line -mx-3 flex items-center gap-3 rounded-control px-3 transition-colors ${mine ? "bg-primary/12" : "hover:bg-white/5"}`}
    >
      {before}
      <Link
        href={mine ? "/settings" : `/people/${person.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3"
      >
        <Avatar person={person} className="size-11 text-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{person.name || t("Без имени")}</span>
          {text && <span className="block truncate text-sm text-muted">{text}</span>}
        </span>
      </Link>
      {children}
    </li>
  );
}
