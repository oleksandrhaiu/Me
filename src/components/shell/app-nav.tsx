"use client";

import { t } from "@/lib/i18n";
import { motion, Reorder } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { ICONS } from "@/components/icon";
import { Avatar } from "@/components/account/avatar";
import { Logo } from "@/components/brand/logo";
import type { Person } from "@/lib/people/types";
import type { MobileTab, Prefs } from "@/lib/rules/prefs";
import { pressAgain } from "./again";
import { setSheet, useSheet, useSheetOnScreen } from "./browse";
import { saveNavOrder, useNavOrder } from "./nav-order";
import { useInstalled } from "@/components/use-installed";
import { PHONE, useMedia } from "@/components/use-media";
import { inOrder } from "@/lib/rules/sidebar";
import { FriendsRace } from "./friends-race";
import { useLivePrefs } from "./live-prefs";
import { MeMenu } from "./me-menu";
import { isMePath } from "./me-tabs";
import { isTaskPath } from "./task-paths";
import { hasGames } from "@/lib/rules/prefs";

export interface Tab {
  key: MobileTab;
  href: string;
  label: string;
  /** null — вместо значка аватарка. */
  icon: string | null;
  /** Сетка значка: у общих значков (ICONS) она 16, у разделов 24. */
  box?: 16;
}

export const TABS: Tab[] = [
  {
    key: "tasks",
    href: "/",
    get label() {
      return t("Задачи");
    },
    icon: "M9 11.5 11.5 14 20 5.5M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9",
  },
  {
    key: "focus",
    href: "/focus",
    get label() {
      return t("Фокус");
    },
    icon: "M12 8v5l3 2M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM9.5 2h5",
  },
  {
    key: "games",
    href: "/games",
    get label() {
      return t("Игры");
    },
    icon: "M7 11h4M9 9v4m6-1h.01M18 10h.01M7 6h10a5 5 0 0 1 5 5l-.6 4.8a2.6 2.6 0 0 1-4.5 1.4L15 15H9l-1.9 2.2a2.6 2.6 0 0 1-4.5-1.4L2 11a5 5 0 0 1 5-5Z",
  },
  {
    key: "sleep",
    href: "/sleep",
    get label() {
      return t("Сон");
    },
    icon: "M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  },
  {
    key: "habits",
    href: "/habits",
    get label() {
      return t("Привычки");
    },
    icon: "M12 21a9 9 0 1 1 9-9M12 7v5l3 2M16 19l2 2 4-4",
  },
  // Профиль, прогресс, друзья и настройки: всё о самом человеке в одном месте.
  {
    key: "me",
    href: "/me",
    get label() {
      return t("Я");
    },
    icon: null,
  },
  // На компьютере эти трое в меню аватарки, а на телефоне их можно поставить вниз.
  {
    key: "progress",
    href: "/progress",
    get label() {
      return t("Прогресс");
    },
    icon: ICONS.star,
    box: 16,
  },
  {
    key: "people",
    href: "/people",
    get label() {
      return t("Друзья");
    },
    icon: ICONS.people,
    box: 16,
  },
  {
    key: "settings",
    href: "/settings",
    get label() {
      return t("Настройки");
    },
    icon: ICONS.gear,
    box: 16,
  },
];

const MINE: MobileTab[] = ["me", "progress", "people", "settings"];
/** О самом человеке: на компьютере в полосе разделов таких нет. */
export const isMine = (key: MobileTab) => MINE.includes(key);

export function isActive(href: string, path: string) {
  if (href === "/") return isTaskPath(path) || path === "/state";
  if (href === "/me") return isMePath(path);
  return path === href || path.startsWith(`${href}/`);
}

/** Значок раздела одной толщины, какой бы ни была его сетка. */
export function TabGlyph({ tab, className }: { tab: Tab; className: string }) {
  const box = tab.box ?? 24;
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${box} ${box}`}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={(1.9 * box) / 24}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={tab.icon ?? ""} />
    </svg>
  );
}

/** Значок раздела, а у «Я» — аватарка. */
function TabIcon({
  tab,
  person,
  active,
  size,
}: {
  tab: Tab;
  person: Pick<Person, "name" | "emoji" | "photo">;
  active: boolean;
  /** На телефоне: чем больше разделов в меню, тем меньше. */
  size: string;
}) {
  if (!tab.icon) return <Avatar person={person} className={`${size} text-sm`} />;
  return <TabGlyph tab={tab} className={`${size} md:size-4.5 ${active ? "text-primary" : ""}`} />;
}

const ITEM =
  "relative flex flex-col items-center gap-0.5 rounded-full py-1 font-semibold transition-colors duration-150 active:scale-97 md:h-9 md:flex-row md:gap-2 md:px-4 md:py-0 md:text-sm pointer-coarse:md:h-11";

/** Размер значка и подписи на телефоне по числу кнопок: до четырёх — обычный, дальше каждая ужимает меню, а с восьми остаются одни значки. */
const FIT: { icon: string; text: string; bare?: boolean }[] = [
  { icon: "size-6", text: "text-[0.6875rem]" },
  { icon: "size-5.5", text: "text-[0.65625rem]" },
  { icon: "size-5.5", text: "text-[0.625rem] tracking-tight" },
  { icon: "size-5", text: "text-[0.5625rem] tracking-tight" },
  { icon: "size-6", text: "max-md:py-2.5", bare: true },
];
/** Столько меню проходит под пальцем вверх, прежде чем откроется «Пульт». */
const PULL_PX = 24;

/**
 * На телефоне нижнее меню, как в Todoist: разделы на выбор, хоть все. «Я» открывает «Пульт» со всем
 * остальным (pult.tsx), его же вытягивают из меню вверх. На компьютере полоса
 * сверху: разделы по центру, человек справа. Без игр в настройках нет и раздела игр.
 */
export function AppNav({
  person,
  prefs: serverPrefs,
  order = [],
}: {
  person: Pick<Person, "name" | "emoji" | "photo">;
  prefs: Pick<Prefs, "pointsMode" | "mobileTabs">;
  /** Свой порядок разделов (settings.sidebar.nav). */
  order?: MobileTab[];
}) {
  // Меню и выбор в настройках, и с другого устройства, видит сразу.
  const prefs = useLivePrefs(serverPrefs);
  const pathname = usePathname();
  const browse = useSheet() === "browse";
  // Уезжающий лист меню ещё держит под собой: иначе он на миг накрыл бы кнопки.
  const above = useSheetOnScreen();
  // С иконки на iPhone разделы сменяют друг друга, а не копятся в истории (edge-guard.tsx).
  const installed = useInstalled();
  const saved = useNavOrder(order);
  // Пока тащат, порядок живёт здесь, в аккаунт он уходит, когда раздел отпустили.
  const [dragged, setDragged] = useState<MobileTab[] | null>(null);
  const moved = useRef(false);
  const canDrag = useMedia("(min-width: 48rem) and (pointer: fine)", false);
  const tabs = inOrder(
    TABS.filter(({ key }) => key !== "games" || hasGames(prefs.pointsMode)),
    ({ key }) => key,
    dragged ?? saved,
  );
  // «Я» на компьютере стоит справа, а не в ряду.
  const first = tabs.find(({ key }) => !isMine(key)) ?? TABS[0];
  const pinned = tabs.filter(({ key }) => prefs.mobileTabs.includes(key));
  const fit = FIT[Math.min(FIT.length - 1, Math.max(0, pinned.length - 4))];
  const hasMe = prefs.mobileTabs.includes("me");
  // Открыт раздел, которого в меню нет: он в «Пульте», значит, подсвечено «Я».
  const elsewhere = !pinned.some(({ key, href }) => key !== "me" && isActive(href, pathname));
  const pull = useRef<{ x: number; y: number } | null>(null);

  // На iPhone окно приложения иногда кончается над полоской «Домой». Фон панели тянется ниже
  // края, и пустой полосы под ней не видно; так же тянутся затемнения и списки дел.
  return (
    <nav
      aria-label={t("Основная навигация")}
      // На телефоне удержание меню открывает его настройку (hold-menu.tsx).
      onContextMenu={(event) => {
        if (!window.matchMedia(PHONE).matches) return;
        event.preventDefault();
        setSheet("tabs");
      }}
      onTouchStart={({ touches }) => {
        pull.current =
          touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
      }}
      onTouchMove={({ touches }) => {
        if (!pull.current || !window.matchMedia(PHONE).matches) return;
        const up = pull.current.y - touches[0].clientY;
        if (Math.abs(up) < PULL_PX || Math.abs(touches[0].clientX - pull.current.x) > Math.abs(up))
          return;
        pull.current = null;
        setSheet(up > 0 ? "browse" : null);
      }}
      className={`fixed inset-x-0 bottom-0 touch-pinch-zoom border-t border-foreground/5 bg-rail px-1 pt-1.5 before:absolute before:inset-x-0 before:top-full before:h-[50vh] before:bg-rail md:before:hidden pb-[max(0.5rem,env(safe-area-inset-bottom))] md:relative md:grid md:h-15 md:shrink-0 md:grid-cols-[1fr_auto_1fr] md:items-center md:border-0 md:bg-transparent md:px-5 md:py-0 ${above ? "z-50" : "z-20"}`}
    >
      {!hasMe && (
        // «Я» убрали: «Пульт» вытягивают за ручку или нажимают на неё.
        <button
          type="button"
          aria-label={t("Все разделы")}
          aria-expanded={browse}
          onClick={() => setSheet(browse ? null : "browse")}
          className="absolute -top-3 left-1/2 z-10 grid h-6 w-20 -translate-x-1/2 place-items-center md:hidden"
        >
          <span className="mt-1.5 h-1 w-8 rounded-full bg-foreground/20" />
        </button>
      )}
      <div className="hidden md:block">
        {/* Логотип ведёт в первый раздел: порядок у каждого свой. */}
        <Link
          href={first.href}
          prefetch
          draggable={false}
          aria-label={t("Gloria: открыть «{0}»", first.label)}
          title={first.label}
          className="-ml-2 inline-flex h-11 items-center rounded-control px-2 transition-transform active:scale-97"
        >
          <Logo id="nav" className="text-2xl" />
        </Link>
      </div>
      <Reorder.Group
        as="ul"
        axis="x"
        values={tabs.map(({ key }) => key)}
        onReorder={setDragged}
        className="relative mx-auto flex max-w-md md:max-w-none md:gap-0.5 md:rounded-full md:bg-(--color-tile) md:p-1"
      >
        {tabs.map((tab) => {
          const me = tab.key === "me";
          const active = me ? elsewhere : isActive(tab.href, pathname);
          // На телефоне видны только выбранные, на компьютере — все, кроме страниц о человеке: они справа.
          const phone = pinned.includes(tab) ? "" : "max-md:hidden";
          const label = <span className={fit.bare ? "max-md:hidden" : ""}>{tab.label}</span>;
          return (
            <Reorder.Item
              as="li"
              key={tab.key}
              value={tab.key}
              // Мышью разделы переставляют, пальцем по меню только нажимают.
              dragListener={canDrag}
              whileDrag={{ backgroundColor: "var(--color-raised)" }}
              style={{ borderRadius: 999 }}
              onDragStart={() => (moved.current = true)}
              onDragEnd={() => {
                if (dragged) saveNavOrder(dragged);
                setDragged(null);
                // Отпустили над разделом — браузер ещё пришлёт нажатие, это не переход.
                setTimeout(() => (moved.current = false));
              }}
              className={`relative flex-1 ${isMine(tab.key) ? "md:hidden" : ""} ${phone}`}
            >
              {active && (
                <motion.span
                  aria-hidden
                  layoutId="nav-active"
                  transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                  style={{ borderRadius: 999 }}
                  className="absolute inset-0 bg-primary/20"
                />
              )}
              {me ? (
                <button
                  type="button"
                  aria-expanded={browse}
                  aria-label={fit.bare ? tab.label : undefined}
                  onClick={() => setSheet(browse ? null : "browse")}
                  className={`${ITEM} ${fit.text} w-full ${browse || active ? "text-foreground" : "text-muted"}`}
                >
                  <TabIcon tab={tab} person={person} active={active} size={fit.icon} />
                  {label}
                </button>
              ) : (
                <Link
                  href={tab.href}
                  prefetch
                  replace={installed}
                  draggable={false}
                  onClick={(event) => {
                    if (moved.current) return event.preventDefault();
                    // Раздел уже открыт — адрес не сменится, лист закрываем сами.
                    setSheet(null);
                    // Этот экран и так открыт: наверх, а потом к началу раздела.
                    if (pathname !== tab.href || !window.matchMedia(PHONE).matches) return;
                    event.preventDefault();
                    if (!browse) pressAgain(tab.href);
                  }}
                  aria-label={fit.bare ? tab.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`${ITEM} ${fit.text} ${active ? "text-foreground" : "text-muted hover:text-foreground"}`}
                >
                  <TabIcon tab={tab} person={person} active={active} size={fit.icon} />
                  {label}
                </Link>
              )}
            </Reorder.Item>
          );
        })}
      </Reorder.Group>
      <div className="hidden items-center gap-2 justify-self-end md:flex">
        <FriendsRace />
        <MeMenu person={person} />
      </div>
    </nav>
  );
}
