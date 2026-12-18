"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Icon, ICONS } from "@/components/icon";
import { useRemote } from "@/components/people/remote";
import { plural, t } from "@/lib/i18n";
import type { Friend, Standing } from "@/lib/people/types";

const EVERY_MS = 120_000;
const SHOWN = 3;

/**
 * Друзья у аватарки: значок, а если кто-то сегодня уже набрал очки — тройка лидеров дня, вместе
 * с тобой. Точка — новая заявка в друзья.
 */
export function FriendsRace() {
  const path = usePathname();
  const { data } = useRemote<{ people: Friend[]; table: Standing[] }>("/api/friends", EVERY_MS);
  const active = path === "/people" || path.startsWith("/people/");
  const asks = data?.people.filter(({ friend }) => friend === "received").length ?? 0;
  const hasFriends = (data?.table.length ?? 0) > 1;
  const race = hasFriends
    ? (data?.table ?? [])
        .filter(({ today }) => today > 0)
        .toSorted((a, b) => b.today - a.today)
        .slice(0, SHOWN)
    : [];
  const label = [
    t("Друзья"),
    ...race.map(({ name, me, today }) =>
      t("{0}: {1} сегодня", me ? t("ты") : name, plural(today, "очко|очка|очков")),
    ),
    asks > 0 ? t("Заявки в друзья: {0}", asks) : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href="/people"
      prefetch
      aria-label={label}
      title={label}
      aria-current={active ? "page" : undefined}
      className={`relative flex h-10 items-center gap-2 rounded-full px-3 transition-colors ${
        active
          ? "bg-primary/20 text-foreground"
          : "text-muted hover:bg-white/8 hover:text-foreground"
      }`}
    >
      <Icon path={ICONS.people} className="size-4.5" />
      {race.map(({ id, name, emoji, photo, me, today }, index) => (
        <span key={id} className="flex items-center gap-1">
          <Avatar
            person={{ name, emoji, photo }}
            className={`size-6 text-xs ${me ? "ring-2 ring-primary" : ""}`}
          />
          <span
            className={`text-xs font-bold tabular-nums ${index === 0 ? "text-amber" : "text-foreground"}`}
          >
            {today}
          </span>
        </span>
      ))}
      {asks > 0 && (
        <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-glow" />
      )}
    </Link>
  );
}
