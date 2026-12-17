"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { Segments } from "@/components/segments";
import { useToday } from "@/components/today/today-provider";
import type { Rating } from "@/lib/people/types";
import { Empty, Loading, PeoplePage } from "./people-page";
import { request, useRemote } from "./remote";
import { formatDays } from "./streak";

const PERIODS = [
  { key: "week", label: "Неделя" },
  { key: "all", label: "Всё время" },
] as const;
const CIRCLES = [
  { key: "all", label: "Все" },
  { key: "friends", label: "Друзья" },
] as const;
const MEDALS: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

/** Таблица по очкам и живые стрики. В ней только те, кто сам решил участвовать. */
export function RatingScreen({ me }: { me: string }) {
  const { showToast } = useToday();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("week");
  const [who, setWho] = useState<(typeof CIRCLES)[number]["key"]>("all");
  const { data, error, reload } = useRemote<Rating>(`/api/rating?period=${period}&who=${who}`);
  const [pending, setPending] = useState(false);

  async function join(on: boolean) {
    setPending(true);
    const result = await request("PUT", "/api/rating", { on });
    if (result.error) showToast({ id: "rating", title: result.error, tone: "error" });
    else await reload();
    setPending(false);
  }

  return (
    <PeoplePage>
      {data && data.streaks.length > 0 && (
        <section aria-label="Живые стрики" className="flex flex-col gap-3">
          <h2 className="font-bold">Держатся подряд</h2>
          <ul className="-mx-4 flex gap-5 overflow-x-auto px-4 pt-2 pb-2 [scrollbar-width:none]">
            {data.streaks.map((item) => (
              <li key={`${item.id}-${item.kind}`} className="w-20 shrink-0">
                <Link href={`/people/${item.id}`} className="group flex flex-col items-center text-center">
                  <span className="relative">
                    <Avatar
                      person={item}
                      className="size-16 text-2xl ring-2 ring-glow/70 ring-offset-4 ring-offset-background transition group-hover:ring-glow"
                    />
                    <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-glow px-2 font-mono text-xs leading-5 font-bold whitespace-nowrap text-background tabular-nums">
                      {item.days}
                    </span>
                  </span>
                  <span className="mt-3 w-full truncate text-sm font-semibold">{item.name}</span>
                  <span className="text-xs text-muted">
                    {item.kind === "sleep" ? "сон" : "дела"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data && !data.joined && (
        <section className="flex flex-wrap items-center gap-4 rounded-card bg-primary/12 p-5">
          <div className="min-w-56 flex-1">
            <p className="font-bold">Тебя здесь пока нет</p>
            <p className="text-sm text-muted">
              Все увидят твои имя, аватар, очки и стрики сна и дел. Выйти можно в любой момент
            </p>
          </div>
          <button type="button" disabled={pending} onClick={() => void join(true)} className="btn btn-primary">
            Участвовать
          </button>
        </section>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        <Segments label="Период" options={PERIODS} value={period} onChange={setPeriod} />
        <Segments label="Кто" options={CIRCLES} value={who} onChange={setWho} />
      </div>

      {!data && <Loading error={error} />}
      {data?.rows.length === 0 && (
        <Empty>{who === "friends" ? "Из друзей пока никто не участвует" : "Пока никого. Можно стать первым"}</Empty>
      )}
      {data && data.rows.length > 0 && (
        <ol className="flex flex-col">
          {data.rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/people/${row.id}`}
                aria-current={row.id === me ? "true" : undefined}
                className={`flex items-center gap-4 rounded-control px-3 py-3 transition-colors ${
                  row.id === me ? "bg-primary/15" : "hover:bg-white/5"
                }`}
              >
                <span className="w-8 shrink-0 text-center font-mono font-bold text-muted tabular-nums">
                  {MEDALS[row.place] ? (
                    <span role="img" aria-label={`${row.place} место`} className="text-xl">
                      {MEDALS[row.place]}
                    </span>
                  ) : (
                    row.place
                  )}
                </span>
                <Avatar person={row} className="size-10 text-lg" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{row.name}</span>
                  {row.streak > 0 && (
                    <span className="block text-sm text-muted">🔥 {formatDays(row.streak)} подряд</span>
                  )}
                </span>
                <span className="font-mono text-lg font-bold tabular-nums">{row.points}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
      {data && (
        <p className="text-sm text-muted">
          Сегодняшние очки попадут сюда, когда закроется день.
          {data.joined && (
            <>
              {" "}
              <button
                type="button"
                disabled={pending}
                onClick={() => void join(false)}
                className="font-bold text-foreground"
              >
                Не показывать меня
              </button>
            </>
          )}
        </p>
      )}
    </PeoplePage>
  );
}
