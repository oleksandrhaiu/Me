"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { Avatar } from "@/components/account/avatar";
import { useFadeOut } from "@/components/ghost";
import { Icon, ICONS } from "@/components/icon";
import { fireOf, FireRing, type Fire } from "@/components/people/fire";
import { useRemote } from "@/components/people/remote";
import { useInstalled } from "@/components/use-installed";
import { plural, t } from "@/lib/i18n";
import type { Person, Standing } from "@/lib/people/types";
import { isIn, isMePath, ME_PAGES } from "./me-tabs";

/** Мышь просто проходит мимо — меню не выскакивает; сорвалась с края — не пропадает сразу. */
const OPEN_MS = 140;
const CLOSE_MS = 260;
/** Навёл и тут же нажал: меню только что открылось само, и нажатие его не закрывает. */
const JUST_OPENED_MS = 400;

type Me = Pick<Person, "name" | "emoji" | "photo">;

/**
 * Аватарка справа сверху и её меню: всё о самом человеке в один клик. Открывается наведением и нажатием,
 * пальцем — нажатием. На телефоне его нет, там «Пульт» (pult.tsx).
 */
export function MeMenu({ person }: { person: Me }) {
  const path = usePathname();
  const onMe = isMePath(path);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const openedAt = useRef(0);

  const set = useCallback((next: boolean) => {
    clearTimeout(timer.current);
    if (next) openedAt.current = performance.now();
    setOpen(next);
  }, []);
  const hover = (event: PointerEvent, next: boolean, ms: number) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (next !== open) timer.current = setTimeout(() => set(next), ms);
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: globalThis.PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) set(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      const inside = box.current?.contains(document.activeElement);
      set(false);
      if (inside) button.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open, set]);

  return (
    <div
      ref={box}
      onPointerEnter={(event) => hover(event, true, OPEN_MS)}
      onPointerLeave={(event) => hover(event, false, CLOSE_MS)}
      onBlur={(event) => {
        // Ушли клавишей Tab дальше меню.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) set(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={t("Я: профиль, прогресс, друзья и настройки")}
        aria-expanded={open}
        onClick={() => {
          const fresh = performance.now() - openedAt.current < JUST_OPENED_MS;
          set(!open || fresh);
        }}
        className={`block rounded-full p-1 transition ${
          onMe
            ? "bg-primary/20 ring-2 ring-primary"
            : "hover:bg-foreground/8 aria-expanded:bg-foreground/12"
        }`}
      >
        <Avatar person={person} className="size-8 text-base" />
      </button>
      {open && <MenuCard person={person} path={path} onPick={() => set(false)} />}
    </div>
  );
}

/** Свет под мышью: горит сегодня — тёплый, неделю подряд — фиолетовый, как кольцо у аватарки. */
const GLOW: Record<NonNullable<Fire>, string> = {
  hot: "bg-[radial-gradient(circle_at_2rem_50%,#a855f7,#7c3aed_35%,transparent_75%)]",
  warm: "bg-[radial-gradient(circle_at_2rem_50%,#fbbf24,#f97316_35%,transparent_75%)]",
};

const ROW =
  "flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-semibold transition-colors hover:bg-foreground/8 aria-[current]:bg-primary/20 pointer-coarse:min-h-11";

function MenuCard({ person, path, onPick }: { person: Me; path: string; onPick: () => void }) {
  const card = useRef<HTMLDivElement>(null);
  useFadeOut(card);
  const installed = useInstalled();
  // Те же данные, что у значка друзей рядом: к открытию они обычно уже есть.
  const { data } = useRemote<{ table: Standing[] }>("/api/friends");
  const mine = data?.table.find(({ me }) => me);
  const streak = mine?.streak ?? 0;
  const fire = mine ? fireOf(mine) : null;
  const busy = (data?.table ?? []).filter(({ me, active }) => !me && active).slice(0, 3);
  const row = (href: string, label: string, icon: string) => (
    <Link
      key={href}
      href={href}
      prefetch
      replace={installed}
      onClick={onPick}
      aria-current={isIn(href, path) ? "page" : undefined}
      className={ROW}
    >
      <Icon path={icon} className="size-4.5 text-muted" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {href === "/people" && busy.length > 0 && (
        <span aria-hidden className="flex -space-x-1.5">
          {busy.map((friend) => (
            <span key={friend.id} className="flex rounded-full ring-2 ring-raised">
              <Avatar person={friend} className="size-6 text-xs" />
            </span>
          ))}
        </span>
      )}
    </Link>
  );
  // Профиль открывает сама шапка с именем.
  const pages = ME_PAGES.filter(({ href }) => href !== "/me" && href !== "/settings");
  const settings = ME_PAGES.find(({ href }) => href === "/settings")!;

  // fixed, а не absolute: снимок для затухания переезжает в body и должен остаться на месте.
  return (
    <div
      ref={card}
      className="pop-in fixed top-[calc(var(--top)+3.75rem)] right-5 z-40 flex w-66 flex-col rounded-2xl border border-foreground/10 bg-raised p-1.5 shadow-2xl shadow-shade/60"
    >
      <Link
        href="/me"
        prefetch
        replace={installed}
        onClick={onPick}
        title={t("Профиль")}
        aria-current={path === "/me" ? "page" : undefined}
        className="group/me relative isolate mb-1 flex items-center gap-3 overflow-hidden rounded-control px-3 py-2.5 transition-colors hover:bg-foreground/6 active:scale-99 aria-[current]:bg-primary/20"
      >
        {fire && (
          <span
            aria-hidden
            className={`absolute inset-0 -z-10 origin-left scale-x-50 opacity-0 transition-[opacity,scale] duration-500 ease-out group-hover/me:scale-x-100 group-hover/me:opacity-25 group-focus-visible/me:scale-x-100 group-focus-visible/me:opacity-25 ${GLOW[fire]}`}
          />
        )}
        <FireRing fire={fire}>
          <Avatar person={person} className="size-10 text-xl" />
        </FireRing>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{person.name}</p>
          {streak > 0 && (
            <p className="text-sm text-muted">{t("{0} подряд", plural(streak, "день|дня|дней"))}</p>
          )}
        </div>
        <Icon
          path={ICONS.next}
          className="size-4 -translate-x-1 text-muted opacity-0 transition duration-200 group-hover/me:translate-x-0 group-hover/me:opacity-100"
        />
      </Link>
      <nav aria-label={t("Я")} className="flex flex-col gap-px">
        {pages.map(({ href, label, icon }) => row(href, label, icon))}
        <hr className="mx-3 my-1.5 border-foreground/8" />
        {row("/state", t("Болеешь или нет сил?"), ICONS.calm)}
        {/* Настройки последние: там их и ищут. */}
        {row(settings.href, settings.label, settings.icon)}
      </nav>
    </div>
  );
}
