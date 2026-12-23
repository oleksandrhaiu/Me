"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { formatShortDay } from "@/components/today/format";
import { ListMark } from "@/components/today/list-mark";
import { homeOf, LISTS, tagsOf, type ListKey } from "@/components/today/lists";
import { useKeyboard } from "@/components/today/mobile-add";
import { useToday } from "@/components/today/today-provider";
import { useInstalled } from "@/components/use-installed";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import type { ListColor } from "@/lib/rules/list-color";
import { search } from "@/lib/rules/search";
import { swipeAxis } from "@/lib/rules/swipe";
import { TABS } from "./app-nav";
import { setSheet, sheetGone, useSheet } from "./browse";
import { hasGames } from "@/lib/rules/prefs";

const FIELD = "search-field";
/** Поверх экрана что-то открыто: тянуть нечего. */
const OVER = "dialog[open], [data-overlay], [role=dialog], [role=menu]";
/** Значок едет медленнее пальца и дальше этого не уходит. */
const PULL = 0.45;
const READY_PX = 56;
const MAX_PX = 84;
const MAX_FOUND = 30;

const close = () => setSheet(null);

/** Курсор — в том же нажатии: иначе iPhone не откроет клавиатуру. */
export function openSearch() {
  flushSync(() => setSheet("search"));
  document.getElementById(FIELD)?.focus({ preventScroll: true });
}

/**
 * Поиск на телефоне: потянул экран вниз от самого верха или нажал «Поиск» в «Обзоре». Ищет среди
 * задач, привычек, списков, меток и разделов по тому, что уже загружено, поэтому отвечает сразу.
 */
export function Search() {
  const phone = useMedia(PHONE, false);
  const open = useSheet() === "search";
  if (!phone) return null;
  return createPortal(
    <>
      <Pull />
      <AnimatePresence onExitComplete={sheetGone}>{open && <Panel />}</AnimatePresence>
    </>,
    document.body,
  );
}

/** Под пальцем своя прокрутка или свой ввод. */
function busy(from: Element): boolean {
  if (from.closest("input, textarea, select, [contenteditable]")) return true;
  for (let node: Element | null = from; node && node !== document.body; node = node.parentElement) {
    if (node.scrollTop > 0 || getComputedStyle(node).touchAction === "none") return true;
  }
  return false;
}

/** Значок лупы, который вытягивают из-за верхнего края. */
function Pull() {
  const mark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = mark.current;
    if (!box) return;
    let start: { x: number; y: number } | null = null;
    let pulling = false;
    let ready = false;

    const place = (offset: number, animated: boolean) => {
      box.style.transition = animated ? "translate 200ms ease-out, opacity 200ms ease-out" : "none";
      box.style.translate = `0 ${offset}px`;
      box.style.opacity = String(Math.min(1, offset / READY_PX));
    };
    const drop = () => {
      if (pulling) place(0, true);
      start = null;
      pulling = false;
      ready = false;
      delete box.dataset.ready;
    };
    const down = (event: TouchEvent) => {
      drop();
      const target = event.target as Element;
      if (event.touches.length !== 1 || window.scrollY > 0 || !target.closest("main")) return;
      if (document.querySelector(OVER) || busy(target)) return;
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      if (!pulling) {
        const axis = swipeAxis(dx, dy);
        if (axis === "x" || dy < 0 || window.scrollY > 0 || event.touches.length > 1) {
          start = null;
          return;
        }
        // Движение вниз не отдаём браузеру раньше, чем он решит, что это прокрутка.
        if (dy > 4 && dy > Math.abs(dx) && event.cancelable) event.preventDefault();
        if (axis === null) return;
        pulling = true;
      }
      if (event.cancelable) event.preventDefault();
      const offset = Math.min(MAX_PX, Math.max(0, dy) * PULL);
      place(offset, false);
      const now = offset >= READY_PX;
      if (now === ready) return;
      ready = now;
      box.toggleAttribute("data-ready", now);
      if (now) navigator.vibrate?.(8);
    };
    const up = () => {
      const go = pulling && ready;
      drop();
      if (go) openSearch();
    };
    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", drop);
    return () => {
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", drop);
    };
  }, []);
  return (
    <div
      ref={mark}
      aria-hidden
      className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)-2.75rem)] left-1/2 z-30 -ml-5.5 grid size-11 place-items-center rounded-full bg-raised text-muted opacity-0 shadow-lg shadow-shade/40 transition-colors data-ready:bg-primary data-ready:text-background"
    >
      <Icon path={ICONS.search} className="size-5" />
    </div>
  );
}

interface Found {
  key: string;
  title: string;
  note?: string;
  icon: string;
  color?: ListColor | null;
  done?: boolean;
  go: () => void;
}

function Panel() {
  const { state, setList, openTask, openHabit } = useToday();
  const [query, setQuery] = useState("");
  // Закрыли — страницу отпускаем сразу, не дожидаясь, пока поиск погаснет.
  const keyboard = useKeyboard(useSheet() === "search");
  const router = useRouter();
  const path = usePathname();
  const installed = useInstalled();

  function open(href: string, then?: () => void) {
    // Сначала закрываем: пока поиск открыт, страница под ним закреплена.
    flushSync(close);
    then?.();
    if (path === href) return;
    if (installed) router.replace(href);
    else router.push(href);
  }
  const toList = (key: ListKey) => () => open("/", () => setList(key));

  const pages: Found[] = [
    ...TABS.filter(
      ({ key }) => key !== "me" && (key !== "games" || hasGames(state.prefs.pointsMode)),
    ).map(({ key, href, label }) => ({ key, title: label, href, icon: PAGE_ICONS[key] })),
    { key: "profile", title: t("Профиль"), href: "/me", icon: ICONS.user },
    { key: "progress", title: t("Прогресс"), href: "/progress", icon: ICONS.star },
    { key: "people", title: t("Друзья"), href: "/people", icon: ICONS.people },
    { key: "settings", title: t("Настройки"), href: "/settings", icon: ICONS.gear },
    { key: "trash", title: t("Корзина"), href: "/archive", icon: ICONS.trash },
  ].map(({ href, ...page }) => ({ ...page, go: () => open(href) }));
  const lists: Found[] = [
    ...LISTS.map(({ key, label, icon }) => ({ key, title: label, icon, go: toList(key) })),
    ...state.lists.map(({ id, title, color }) => ({
      key: id,
      title,
      icon: ICONS.list,
      color,
      go: toList(`list:${id}`),
    })),
    ...tagsOf(state.tasks).map((tag) => ({
      key: `tag:${tag}`,
      title: `#${tag}`,
      icon: ICONS.tag,
      go: toList(`tag:${tag}`),
    })),
  ];
  // Повторы одной и той же сделанной задачи — одной строкой.
  const doneTitles = new Set<string>();
  const tasks: Found[] = state.tasks
    .filter(({ archived, done, title }) => {
      if (archived || (done && doneTitles.has(title))) return false;
      if (done) doneTitles.add(title);
      return true;
    })
    .map((task) => ({
      key: task.id,
      title: task.title,
      note: task.day && !task.done ? formatShortDay(task.day, state.dayDate, true) : undefined,
      icon: task.done ? ICONS.done : ICONS.circle,
      done: task.done,
      go: () =>
        open("/", () => {
          setList(homeOf(task, state.dayDate));
          openTask(task.id);
        }),
    }));
  const habits: Found[] = state.habits.map(({ id, name }) => ({
    key: id,
    title: name,
    icon: ICONS.repeat,
    go: () => open("/habits", () => openHabit(id)),
  }));

  const asked = query.trim() !== "";
  const find = (items: Found[]) => search(items, query, ({ title }) => title).slice(0, MAX_FOUND);
  const groups = asked
    ? [
        {
          title: t("Задачи"),
          // Открытые всегда выше сделанных.
          items: [false, true].flatMap((done) => find(tasks.filter((task) => task.done === done))),
        },
        { title: t("Привычки"), items: find(habits) },
        { title: t("Списки"), items: find(lists) },
        { title: t("Разделы"), items: find(pages) },
      ].filter(({ items }) => items.length > 0)
    : [{ title: t("Разделы"), items: pages }];

  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label={t("Поиск")}
      data-overlay="always"
      initial={{ opacity: 0, y: -24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16, transition: { duration: 0.14 } }}
      onKeyDown={(event) => event.key === "Escape" && close()}
      style={{ paddingBottom: keyboard }}
      className="fixed inset-x-0 top-(--pan,0px) z-60 flex h-lvh flex-col bg-background pt-(--top)"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (asked) groups[0]?.items[0]?.go();
        }}
        className="flex items-center gap-1 px-4 pt-3 pb-2"
      >
        <label className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-tile px-4">
          <Icon path={ICONS.search} className="size-4.5 text-muted" />
          <input
            id={FIELD}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("Поиск")}
            placeholder={t("Задача, привычка, раздел")}
            autoComplete="off"
            enterKeyHint="go"
            className="min-w-0 flex-1 bg-transparent caret-primary outline-none [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        <button type="button" onClick={close} className="btn btn-sm h-11 bg-transparent px-3">
          {t("Закрыть")}
        </button>
      </form>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        {groups.length === 0 && (
          <p className="py-10 text-center text-muted">{t("Ничего не нашлось")}</p>
        )}
        {groups.map(({ title, items }) => (
          <section key={title} aria-label={title} className="pt-3">
            <h2 className="group-title">{title}</h2>
            <ul className="group-card mt-1.5">
              {items.map((item) => (
                <li key={item.key} className="row-line">
                  <button
                    type="button"
                    onClick={item.go}
                    className="flex min-h-12 w-full items-center gap-3 rounded-control px-3 text-left active:bg-foreground/8"
                  >
                    {item.color !== undefined ? (
                      <ListMark color={item.color} className="size-4.5" />
                    ) : (
                      <Icon path={item.icon} className="size-4.5 text-muted" />
                    )}
                    <span
                      className={`min-w-0 flex-1 truncate ${item.done ? "text-muted line-through" : ""}`}
                    >
                      {item.title}
                    </span>
                    {item.note && <span className="text-xs text-muted">{item.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </motion.div>
  );
}

const PAGE_ICONS = {
  tasks: ICONS.done,
  focus: ICONS.focus,
  games: ICONS.gamepad,
  sleep: ICONS.moon,
  habits: ICONS.repeat,
  me: ICONS.user,
} as const;
