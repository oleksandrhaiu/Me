"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useToday } from "@/components/today/today-provider";
import { useInstalled } from "@/components/use-installed";
import { PHONE } from "@/components/use-media";
import { neighbour, sectionLine, sideOf } from "@/lib/rules/sections";
import { inOrder } from "@/lib/rules/sidebar";
import { pageOffset, swipeAxis, turnsPage } from "@/lib/rules/swipe";
import { TABS } from "./app-nav";
import { hasGames } from "@/lib/rules/prefs";

/** Свои движения вбок или свой ввод: здесь раздел не листаем. */
const OWN = "[data-swipe-row], input, textarea, select, [contenteditable]";
/** Поверх экрана что-то открыто. */
const OVER = "dialog[open], [data-overlay], [role=dialog], [role=menu]";
/** У краёв экрана браузер листает свою историю. */
const EDGE_PX = 24;
/** Новый экран так и не пришёл: возвращаем прежний. */
const GIVE_UP_MS = 6000;
const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Прокручивается ли вбок что-нибудь под пальцем: недели, полка игр, круг фокуса. */
function movesItself(from: Element): boolean {
  for (let node: Element | null = from; node && node !== document.body; node = node.parentElement) {
    const { overflowX, touchAction } = getComputedStyle(node);
    if (touchAction === "none") return true;
    if (/auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth + 1) return true;
  }
  return false;
}

/**
 * Экран раздела. На телефоне соседний открывают свайпом: по свободному месту экрана или по нижнему
 * меню. Строки задач и привычек смахиваются сами, их не трогаем. Новый экран приходит со своей
 * стороны и после свайпа, и после нажатия в меню. Всё, что закреплено на экране («+»), стоит вне
 * main: сдвиг иначе утащил бы и его.
 */
export function SwipePages({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const installed = useInstalled();
  const { prefs, sidebar } = useToday().state;
  const main = useRef<HTMLElement>(null);

  const line = useMemo(() => {
    const tabs = TABS.map(({ key }) => key).filter(
      (key) => key !== "games" || hasGames(prefs.pointsMode),
    );
    return sectionLine(
      inOrder(tabs, (key) => key, sidebar.nav),
      prefs.mobileTabs,
    );
  }, [prefs.pointsMode, prefs.mobileTabs, sidebar.nav]);

  const shown = useRef(path);
  useLayoutEffect(() => {
    const from = shown.current;
    shown.current = path;
    const box = main.current;
    if (!box || from === path) return;
    box.style.transition = "none";
    box.style.translate = "";
    box.style.opacity = "";
    const side = sideOf(line, from, path);
    if (!side || still() || !window.matchMedia(PHONE).matches) return;
    box.animate(
      [
        { translate: `${side * 48}px 0`, opacity: 0 },
        { translate: "0 0", opacity: 1 },
      ],
      { duration: 240, easing: EASE },
    );
  }, [path, line]);

  // Соседей загружаем заранее: свайп открывает их сразу.
  useEffect(() => {
    if (!window.matchMedia(PHONE).matches) return;
    for (const step of [1, -1] as const) {
      const next = neighbour(line, path, step);
      if (next) router.prefetch(next);
    }
  }, [line, path, router]);

  useEffect(() => {
    const box = main.current;
    if (!box || !line.includes(path)) return;
    let start: { x: number; y: number } | null = null;
    let moving = false;
    let last = { x: 0, at: 0, speed: 0 };
    let waiting: ReturnType<typeof setTimeout> | undefined;

    const nextFor = (dx: number) => neighbour(line, path, dx < 0 ? 1 : -1);
    const place = (offset: number, opacity: number, animated: boolean) => {
      box.style.transition = animated ? `translate 220ms ${EASE}, opacity 220ms ${EASE}` : "none";
      box.style.translate = offset ? `${offset}px 0` : "";
      box.style.opacity = opacity < 1 ? String(opacity) : "";
    };

    const down = (event: TouchEvent) => {
      if (moving) place(0, 1, true);
      start = null;
      moving = false;
      if (event.touches.length !== 1 || !window.matchMedia(PHONE).matches) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const target = event.target as Element;
      if (!target.closest("main, nav")) return;
      if (!installed && (x < EDGE_PX || x > window.innerWidth - EDGE_PX)) return;
      if (target.closest(OWN) || document.querySelector(OVER) || movesItself(target)) return;
      start = { x, y };
      last = { x, at: event.timeStamp, speed: 0 };
    };
    const move = (event: TouchEvent) => {
      if (!start) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const dx = x - start.x;
      if (!moving) {
        const axis = swipeAxis(dx, y - start.y);
        if (axis === null) return;
        // Прокрутка уже началась — раздел стоит на месте.
        if (axis === "y" || event.touches.length > 1 || !event.cancelable) {
          start = null;
          return;
        }
        moving = true;
      }
      if (event.cancelable) event.preventDefault();
      const passed = Math.max(1, event.timeStamp - last.at);
      last = { x, at: event.timeStamp, speed: (x - last.x) / passed };
      const allowed = nextFor(dx) !== null;
      const share = Math.min(1, Math.abs(dx) / window.innerWidth);
      if (!still()) place(pageOffset(dx, allowed), allowed ? 1 - share * 0.6 : 1, false);
    };
    const up = (event: TouchEvent) => {
      if (!start || !moving) return void (start = null);
      const dx = event.changedTouches[0].clientX - start.x;
      const speed = event.timeStamp - last.at > 80 ? 0 : last.speed;
      const next = nextFor(dx);
      start = null;
      moving = false;
      if (event.type !== "touchend" || !next || !turnsPage(dx, window.innerWidth, speed)) {
        return place(0, 1, true);
      }
      if (!still()) place(Math.sign(dx) * window.innerWidth * 0.4, 0, true);
      // С иконки на iPhone разделы сменяют друг друга, а не копятся в истории, как и в меню.
      if (installed) router.replace(next);
      else router.push(next);
      waiting = setTimeout(() => place(0, 1, true), GIVE_UP_MS);
    };

    document.addEventListener("touchstart", down, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", up);
    document.addEventListener("touchcancel", up);
    return () => {
      clearTimeout(waiting);
      document.removeEventListener("touchstart", down);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", up);
      document.removeEventListener("touchcancel", up);
    };
  }, [line, path, installed, router]);

  return (
    <main ref={main} className="min-w-0 flex-1 max-md:touch-pan-y max-md:touch-pinch-zoom">
      {children}
    </main>
  );
}
