"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import { HabitFill } from "@/components/habits/habit-fill";
import { Icon, ICONS } from "@/components/icon";
import { fireOf, FireRing } from "@/components/people/fire";
import { useRemote } from "@/components/people/remote";
import { formatDays } from "@/components/people/streak";
import { useNextMark } from "@/components/sleep/sleep-now";
import { stateLink } from "@/components/state-choices";
import { formatDuration } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { weekdayNames } from "@/components/today/weekdays";
import { useCanInstall, useInstalled } from "@/components/use-installed";
import { t } from "@/lib/i18n";
import type { Friend, Person, Standing } from "@/lib/people/types";
import type { Activity } from "@/lib/rules/activity";
import { focusSeconds } from "@/lib/rules/focus";
import { isAwaited } from "@/lib/rules/habit-week";
import { hasGames, hasPoints } from "@/lib/rules/prefs";
import { isActive, isMine, TabGlyph, TABS } from "./app-nav";
import { setSheet } from "./browse";
import { isIn } from "./me-tabs";
import { NowCards } from "./now-cards";

const close = () => setSheet(null);
const FACES = 3;

/** Лист уже почти на месте, когда плитки встают на свои. */
const START = 0.05;
const STEP = 0.028;

/** Плитка мягко встаёт на место: волна идёт сверху вниз. */
function Rise({
  order,
  className = "",
  children,
}: {
  order: number;
  className?: string;
  children: ReactNode;
}) {
  const still = useReducedMotion();
  const delay = START + order * STEP;
  return (
    <motion.div
      initial={still ? false : { opacity: 0, y: 36, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        visualDuration: 0.38,
        bounce: 0.2,
        delay,
        opacity: { duration: 0.18, delay },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const CARD =
  "relative isolate flex h-18 w-full items-center overflow-hidden rounded-card bg-raised ring-1 ring-foreground/6 ring-inset transition-transform active:scale-97 aria-[current]:ring-2 aria-[current]:ring-primary/60";
const WIDE = `${CARD} gap-3 px-3.5`;
const SMALL = `${CARD} flex-col justify-center gap-1 px-0.5 text-center text-[0.6875rem] leading-tight font-semibold tracking-tight`;
const SPAN: Record<number, string> = { 1: "", 2: "col-span-2", 4: "col-span-4" };

/**
 * «Пульт» телефона: лист со всем, чего нет в нижнем меню, карточками разного размера. Открывает его «Я»
 * в меню, а если «Я» убрали — свайп меню вверх.
 */
export function Pult({ path, person }: { path: string; person: Person }) {
  const { state } = useToday();
  const { mobileTabs, pointsMode } = state.prefs;
  const installed = useInstalled();
  const canInstall = useCanInstall();
  const friends = useRemote<{ people: Friend[]; table: Standing[] }>("/api/friends").data;
  const own = friends?.table.find(({ me }) => me);
  // То, что уже стоит в нижнем меню, здесь не повторяем.
  const free = (key: (typeof TABS)[number]["key"]) => !mobileTabs.includes(key);
  const sections = TABS.filter(
    ({ key }) => !isMine(key) && free(key) && (key !== "games" || hasGames(pointsMode)),
  );
  const mood = stateLink(state);
  const withFriends = free("people");
  const withSettings = free("settings");
  const settingsSpan = withSettings ? (withFriends ? 1 : 2) : 0;

  const link = (href: string, active = isIn(href, path)) => ({
    href,
    prefetch: true,
    replace: installed,
    onClick: close,
    "aria-current": active ? ("page" as const) : undefined,
  });

  const cards: { key: string; span: number; node: ReactNode }[] = [
    {
      key: "me",
      // Рядом с разделами — половина ширины, а если пары не хватило, вся.
      span: sections.length % 2 ? 2 : 4,
      node: (
        <Link {...link("/me")} className={WIDE}>
          <FireRing fire={own ? fireOf(own) : null}>
            <Avatar person={person} className="size-10 text-xl" />
          </FireRing>
          <Words
            title={person.name}
            note={own && own.streak > 0 ? t("{0} подряд", formatDays(own.streak)) : t("Профиль")}
          />
        </Link>
      ),
    },
    ...sections.map((tab) => ({
      key: tab.key,
      span: 2,
      node: (
        <Link {...link(tab.href, isActive(tab.href, path))} className={WIDE}>
          <TabGlyph tab={tab} className="size-6 shrink-0 text-muted" />
          <Section tab={tab} />
        </Link>
      ),
    })),
  ];
  if (free("progress")) {
    cards.push({
      key: "progress",
      span: 4,
      node: (
        <Link {...link("/progress")} className={WIDE}>
          <WeekRow id={person.id} />
        </Link>
      ),
    });
  }
  if (withFriends) {
    cards.push({
      key: "people",
      span: 2,
      node: (
        <Link {...link("/people")} className={WIDE}>
          <Faces friends={friends} />
        </Link>
      ),
    });
  }
  cards.push({
    key: "state",
    span: 4 - (withFriends ? 2 : 0) - settingsSpan,
    node: (
      <Link {...link("/state")} className={SMALL}>
        <Icon
          path={mood.icon}
          className={`size-5.5 ${mood.usual ? "text-muted" : "text-primary"}`}
        />
        {mood.usual ? t("Нет сил") : mood.label}
      </Link>
    ),
  });
  if (withSettings) {
    cards.push({
      key: "settings",
      span: settingsSpan,
      node: (
        <Link {...link("/settings")} className={SMALL}>
          <Icon path={ICONS.gear} className="size-5.5 text-muted" />
          {t("Настройки")}
        </Link>
      ),
    });
  }

  return (
    <>
      <Rise order={0} className="flex flex-col gap-2 not-empty:mb-2 [&_.card]:bg-raised">
        <NowCards />
      </Rise>
      <div className="grid grid-cols-4 gap-2">
        {cards.map(({ key, span, node }, index) => (
          <Rise key={key} order={index + 1} className={SPAN[span]}>
            {node}
          </Rise>
        ))}
      </div>
      {canInstall && (
        <Rise order={cards.length + 1} className="flex justify-center">
          <Link
            href="/settings/general"
            onClick={close}
            className="mt-1 flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-muted active:bg-foreground/8"
          >
            <Icon path={ICONS.phone} className="size-4.5" />
            {t("Установить на iPhone")}
          </Link>
        </Rise>
      )}
    </>
  );
}

function Words({ title, note }: { title: string; note?: string | null }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate leading-snug font-semibold">{title}</span>
      {note && <span className="block truncate text-sm text-muted tabular-nums">{note}</span>}
    </span>
  );
}

/** Раздел и его дело сейчас. Где есть часть от целого, карточка залита на неё, как строка привычки. */
function Section({ tab }: { tab: (typeof TABS)[number] }) {
  const { state } = useToday();
  const now = useServerNow();
  const mark = useNextMark();
  let note: string | null = null;
  let share = 0;
  if (tab.key === "focus") {
    const { active } = state.focus;
    const { focusMinutes } = state.points;
    const planned = (active?.plannedMinutes ?? 0) * 60;
    if (active && planned) share = Math.min(1, focusSeconds(active, now) / planned);
    if (focusMinutes > 0) note = formatDuration(focusMinutes);
  } else if (tab.key === "games" && hasPoints(state.prefs.pointsMode)) {
    const { limitMinutes, remainingMinutes } = state.gate;
    if (limitMinutes > 0) share = remainingMinutes / limitMinutes;
    if (remainingMinutes > 0) note = formatDuration(remainingMinutes);
  } else if (tab.key === "sleep" && state.mode !== "sick") {
    note = `${mark.isBed ? t("Отбой") : t("Подъём")} ${mark.target}`;
  } else if (tab.key === "habits") {
    const due = state.habits.filter((habit) => habit.done || isAwaited(habit, state.dayDate));
    const done = due.filter((habit) => habit.done).length;
    if (due.length > 0) {
      share = done / due.length;
      note = t("{0} из {1}", done, due.length);
    }
  }
  return (
    <>
      {share > 0 && (
        <span className="contents [--color-done:var(--color-primary)]">
          <HabitFill share={share} grow />
        </span>
      )}
      <Words title={tab.label} note={note} />
    </>
  );
}

const R = 10;
const LENGTH = 2 * Math.PI * R;

/** Неделя с понедельника: кольцо дня тем полнее, чем больше сделано, как яркость квадратиков в профиле. */
function WeekRow({ id }: { id: string }) {
  const { data } = useRemote<{ activity: Activity }>(`/api/people/${id}`);
  const still = useReducedMotion();
  const levels = data?.activity.levels;
  // Первая неделя начинается с понедельника, поэтому остаток — это нынешняя.
  const passed = levels ? ((levels.length - 1) % 7) + 1 : 0;
  const week = levels?.slice(-passed) ?? [];
  const active = week.filter((level) => level > 0).length;
  return (
    <>
      <Words title={t("Прогресс")} note={levels && t("{0} из {1}", formatDays(active), passed)} />
      {levels !== null && (
        <span aria-hidden className="flex gap-1">
          {weekdayNames().map((name, index) => (
            <span
              key={name}
              className={`relative grid size-6 place-items-center text-[0.625rem] font-bold ${
                index === passed - 1 ? "text-foreground" : "text-muted"
              }`}
            >
              <svg viewBox="0 0 24 24" fill="none" className="absolute inset-0 -rotate-90">
                <circle cx="12" cy="12" r={R} strokeWidth="2" className="stroke-foreground/10" />
                {(week[index] ?? 0) > 0 && (
                  <motion.circle
                    cx="12"
                    cy="12"
                    r={R}
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={`${(LENGTH * week[index]) / 4} ${LENGTH}`}
                    initial={still ? false : { strokeDashoffset: (LENGTH * week[index]) / 4 }}
                    animate={{ strokeDashoffset: 0 }}
                    transition={{ duration: 0.5, delay: 0.2 + index * 0.05, ease: "easeOut" }}
                    className="stroke-primary"
                  />
                )}
              </svg>
              {name.slice(0, 1).toUpperCase()}
            </span>
          ))}
        </span>
      )}
    </>
  );
}

/** Друзья, которые сегодня что-то сделали. Точка — новая заявка. */
function Faces({ friends }: { friends?: { people: Friend[]; table: Standing[] } }) {
  const busy = (friends?.table ?? [])
    .filter(({ me, active }) => !me && active)
    .toSorted((a, b) => b.streak - a.streak)
    .slice(0, FACES);
  const asks = friends?.people.filter(({ friend }) => friend === "received").length ?? 0;
  return (
    <>
      {busy.length === 0 && <Icon path={ICONS.people} className="size-6 shrink-0 text-muted" />}
      <Words title={t("Друзья")} note={asks > 0 ? t("Заявки: {0}", asks) : null} />
      {busy.length > 0 && (
        <span className="flex -space-x-2">
          {busy.map((person) => (
            <FireRing key={person.id} fire={fireOf(person)}>
              <Avatar person={person} className="size-6 text-xs" />
            </FireRing>
          ))}
        </span>
      )}
    </>
  );
}
