"use client";

import { plural, t } from "@/lib/i18n";
import Link from "next/link";
import { useDeferredValue, useState, type ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import { Segments } from "@/components/segments";
import { MeHead } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import type { Friend, Period, Person, Profile, Standing } from "@/lib/people/types";
import { formatPoints } from "@/components/today/format";
import { FriendButton } from "./friend-button";
import { Empty, Loading } from "./people-page";
import { useRemote } from "./remote";
import { fireOf, FireRing } from "./fire";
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

/** Друзья: таблица по задачам, привычкам и очкам, заявки и поиск по имени. */
export function Friends() {
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>("today");
  const text = useDeferredValue(query.trim());
  const friends = useRemote<{ people: Friend[]; table: Standing[] }>("/api/friends");
  const found = useRemote<Profile[]>(`/api/people?q=${encodeURIComponent(text)}`);
  const people = friends.data?.people ?? [];
  const requests = people.filter(({ friend }) => friend !== "friends");
  const table = (friends.data?.table ?? []).toSorted(
    (a, b) =>
      (b.tasks?.[period] ?? -1) - (a.tasks?.[period] ?? -1) ||
      (b.habits?.[period] ?? 0) - (a.habits?.[period] ?? 0) ||
      (b.points?.[period] ?? 0) - (a.points?.[period] ?? 0) ||
      a.name.localeCompare(b.name),
  );

  const refresh = async () => {
    await Promise.all([friends.reload(), found.reload()]);
  };

  return (
    <Screen title={t("Друзья")} head={<MeHead title={t("Друзья")} />}>
      {/* Слева таблица — главное, справа поиск и заявки. На телефоне поиск сверху. */}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <aside className="flex flex-col gap-6 lg:order-2">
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
            <Link
              href="/settings/privacy"
              className="self-start px-4 text-sm text-muted transition-colors hover:text-foreground pointer-coarse:py-2"
            >
              {t("Что видят друзья")}
            </Link>
          </div>
          {text ? (
            <section aria-label={t("Поиск")}>
              {!found.data && <Loading error={found.error} />}
              {found.data?.length === 0 && <Empty>{t("Никого не нашлось")}</Empty>}
              <ul className="group-card">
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
            </section>
          ) : (
            requests.length > 0 && (
              <section aria-label={t("Заявки")} className="flex flex-col gap-3">
                <h2 className="section-title">{t("Заявки")}</h2>
                <ul className="group-card">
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
            )
          )}
        </aside>

        <section aria-label={t("Таблица")} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="section-title">{t("Сделано")}</h2>
            <Segments label={t("Период")} options={PERIODS} value={period} onChange={setPeriod} />
          </div>
          {!friends.data && <Loading error={friends.error} />}
          <Table rows={table} period={period} />
          {table.length === 1 && (
            <p className="py-4 text-center text-muted">{t("Найди друга по имени и позови сюда")}</p>
          )}
        </section>
      </div>
    </Screen>
  );
}

/** Колонки чисел: заголовок над таблицей один на всех. */
const COLUMNS = "grid w-54 shrink-0 grid-cols-3 text-center max-md:hidden";

/** Места по сделанным задачам. Привычки и очки рядом, если человек их не скрыл и не выключил. */
function Table({ rows, period }: { rows: Standing[]; period: Period }) {
  const best = Math.max(1, ...rows.map(({ tasks }) => tasks?.[period] ?? 0));
  // Очки выключены у всех — и колонки нет.
  const scored = rows.some(({ points }) => points);
  return (
    <div className="group-card">
      {rows.length > 0 && (
        <div
          aria-hidden
          className="flex justify-end px-4 pt-2.5 pb-1 text-xs text-muted max-md:hidden"
        >
          <span className={COLUMNS}>
            <span>{t("задачи")}</span>
            <span>{t("привычки")}</span>
            <span>{scored && t("очки")}</span>
          </span>
        </div>
      )}
      <ol>
        {rows.map((person) => {
          const count = person.tasks?.[period] ?? 0;
          // У равных одно место.
          const place = rows.findIndex(({ tasks }) => (tasks?.[period] ?? 0) === count) + 1;
          const tasks = person.tasks?.[period];
          const habits = person.habits?.[period];
          const points = person.points?.[period];
          return (
            <li key={person.id} className="row-line">
              <Link
                href={person.me ? "/me" : `/people/${person.id}`}
                className={`flex items-center gap-3 rounded-control px-4 py-2.5 transition-colors ${
                  person.me
                    ? "bg-linear-to-r from-primary/20 to-primary/4"
                    : "hover:bg-foreground/5"
                }`}
              >
                <span
                  className={`w-4 shrink-0 text-center font-extrabold tabular-nums ${place === 1 && count > 0 ? "text-primary" : "text-muted"}`}
                >
                  {/* Пока ноль, места нет. */}
                  {count > 0 ? place : "–"}
                </span>
                <FireRing fire={fireOf(person)}>
                  <Avatar person={person} className="size-9 text-base" />
                </FireRing>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate leading-5 font-bold">
                      {person.name || t("Без имени")}
                    </span>
                    {person.streak > 0 && (
                      <span className="shrink-0 text-xs text-muted">
                        {t("{0} подряд", formatDays(person.streak))}
                      </span>
                    )}
                  </span>
                  {/* Доля от лидера: видно, насколько близко. */}
                  <span className="h-1 overflow-hidden rounded-full bg-foreground/8">
                    <span
                      className="block h-full rounded-full bg-linear-to-r from-primary/35 to-primary transition-[width] duration-500 ease-out"
                      style={{ width: `${(count / best) * 100}%` }}
                    />
                  </span>
                  {/* На телефоне колонкам тесно: те же числа словами. */}
                  <span className="truncate text-xs text-muted tabular-nums md:hidden">
                    {[
                      tasks !== undefined && plural(tasks, "задача|задачи|задач"),
                      habits !== undefined && plural(habits, "привычка|привычки|привычек"),
                      points !== undefined && formatPoints(points),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                {/* Скрытое и выключенное — пустое место: числа у всех стоят друг под другом. */}
                <span className={`${COLUMNS} text-lg font-extrabold tabular-nums`}>
                  <span>{tasks}</span>
                  <span>{habits}</span>
                  <span className="text-muted">{points}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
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
      className={`row-line flex items-center gap-3 rounded-control px-3 transition-colors ${mine ? "bg-primary/15" : "hover:bg-foreground/5"}`}
    >
      {before}
      <Link
        href={mine ? "/settings/profile" : `/people/${person.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 py-3"
      >
        <Avatar person={person} className="size-10 text-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{person.name || t("Без имени")}</span>
          {text && <span className="block truncate text-sm text-muted">{text}</span>}
        </span>
      </Link>
      {children}
    </li>
  );
}
