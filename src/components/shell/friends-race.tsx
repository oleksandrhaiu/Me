"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Icon, ICONS } from "@/components/icon";
import { fireOf, FireRing } from "@/components/people/fire";
import { useRemote } from "@/components/people/remote";
import { plural, t } from "@/lib/i18n";
import type { Friend, Standing } from "@/lib/people/types";

const EVERY_MS = 120_000;
const SHOWN = 4;

/**
 * Друзья у аватарки: значок и аватарки тех, кто сегодня уже что-то сделал. Они горят, а кто держит
 * режим неделю подряд — горит фиолетовым. Очков здесь нет, они в таблице друзей. Точка — новая
 * заявка в друзья.
 */
export function FriendsRace() {
  const path = usePathname();
  const { data } = useRemote<{ people: Friend[]; table: Standing[] }>("/api/friends", EVERY_MS);
  const active = path === "/people" || path.startsWith("/people/");
  const asks = data?.people.filter(({ friend }) => friend === "received").length ?? 0;
  const hot = (person: Standing) => fireOf(person) === "hot";
  const busy = (data?.table ?? [])
    .filter(({ me, today }) => !me && today > 0)
    .toSorted((a, b) => Number(hot(b)) - Number(hot(a)) || b.today - a.today)
    .slice(0, SHOWN);
  const label = [
    t("Друзья"),
    ...busy.map((person) =>
      hot(person)
        ? t("{0}: {1} подряд", person.name, plural(person.streak, "день|дня|дней"))
        : t("{0}: сегодня в деле", person.name),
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
      className={`relative flex h-10 items-center gap-2.5 rounded-full px-3 transition-colors ${
        active
          ? "bg-primary/20 text-foreground"
          : "text-muted hover:bg-foreground/8 hover:text-foreground"
      }`}
    >
      <Icon path={ICONS.people} className="size-4.5" />
      {busy.length > 0 && (
        <span className="flex -space-x-1.5">
          {busy.map((person) => (
            <span key={person.id} className="flex rounded-full ring-2 ring-background">
              <FireRing fire={fireOf(person)}>
                <Avatar person={person} className="size-6 text-xs" />
              </FireRing>
            </span>
          ))}
        </span>
      )}
      {asks > 0 && (
        <span aria-hidden className="absolute top-1.5 right-1.5 size-2 rounded-full bg-glow" />
      )}
    </Link>
  );
}
