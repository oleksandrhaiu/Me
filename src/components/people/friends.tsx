"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { Fragment, useDeferredValue, useState, type ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import { Segments } from "@/components/segments";
import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import type { Friend, Person, Profile, Standing } from "@/lib/people/types";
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

type Period = (typeof PERIODS)[number]["key"];

const UNIT_NAMES: Record<Standing["unit"], () => string> = {
  points: () => t("Очки"),
  tasks: () => t("Сделанные задачи"),
};

/** Друзья: таблица по очкам или задачам, заявки и поиск по имени. */
export function Friends() {
  const [query, setQuery] = useState("");
  const [period, setPeriod] = useState<Period>("today");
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

  // Своя таблица первой.
  const mine = table.find(({ me }) => me)?.unit ?? "points";
  const tables = [mine, mine === "points" ? "tasks" : "points"]
    .map((unit) => ({
      unit: unit as Standing["unit"],
      rows: table.filter((person) => person.unit === unit),
    }))
    .filter(({ rows }) => rows.length > 0);

  return (
    <Screen title={t("Друзья")} head={<MeTabs />}>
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
            <p className="px-4 text-sm text-muted">
              {t(
                "Друзья видят очки и стрик друг друга. Если очки выключены — число сделанных задач",
              )}
            </p>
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
            <h2 className="section-title">{UNIT_NAMES[tables[0]?.unit ?? "points"]()}</h2>
            <Segments label={t("Период")} options={PERIODS} value={period} onChange={setPeriod} />
          </div>
          {!friends.data && <Loading error={friends.error} />}
          {/* Очки с задачами не сравнить, поэтому у каждых свои места. */}
          {tables.map(({ unit, rows }, index) => (
            <Fragment key={unit}>
              {index > 0 && <h2 className="section-title mt-4">{UNIT_NAMES[unit]()}</h2>}
              <Table rows={rows} period={period} />
            </Fragment>
          ))}
          {table.length === 1 && (
            <p className="py-4 text-center text-muted">{t("Найди друга по имени и позови сюда")}</p>
          )}
        </section>
      </div>
    </Screen>
  );
}

/** Места по очкам или по сделанным задачам. */
function Table({ rows, period }: { rows: Standing[]; period: Period }) {
  const best = Math.max(1, ...rows.map((person) => person[period]));
  return (
    <ol className="group-card">
      {rows.map((person) => {
        // У равных одно место.
        const place = rows.findIndex((item) => item[period] === person[period]) + 1;
        return (
          <li
            key={person.id}
            className={`row-line flex items-center gap-4 rounded-control px-3 transition-colors ${person.me ? "bg-primary/15" : "hover:bg-foreground/5"}`}
          >
            <span
              className={`w-6 shrink-0 text-center text-lg font-extrabold tabular-nums ${place === 1 && person[period] > 0 ? "text-amber" : "text-muted"}`}
            >
              {/* Пока ноль, места нет. */}
              {person[period] > 0 ? place : "–"}
            </span>
            <Link
              href={person.me ? "/settings/profile" : `/people/${person.id}`}
              className="flex min-w-0 flex-1 items-center gap-4 py-4"
            >
              <FireRing fire={fireOf(person)}>
                <Avatar person={person} className="size-12 text-xl" />
              </FireRing>
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-lg font-bold">
                    {person.name || t("Без имени")}
                  </span>
                  <span className="text-2xl leading-none font-extrabold tabular-nums">
                    {person[period]}
                  </span>
                </span>
                {/* Доля от лидера: видно, насколько близко. */}
                <span className="h-1.5 overflow-hidden rounded-full bg-foreground/8">
                  <span
                    className="goal-bar block h-full rounded-full transition-[width] duration-500 ease-out"
                    style={{ width: `${(person[period] / best) * 100}%` }}
                  />
                </span>
                <span className="truncate text-sm text-muted">
                  {[
                    period === "today"
                      ? t("за неделю {0}", person.week)
                      : t("сегодня {0}", person.today),
                    person.streak > 0 && t("{0} подряд", formatDays(person.streak)),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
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
