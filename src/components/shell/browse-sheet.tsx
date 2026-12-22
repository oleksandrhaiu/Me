"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ICONS } from "@/components/icon";
import { ListNav } from "@/components/today/list-nav";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { isActive, TABS } from "./app-nav";
import { setBrowse, useBrowse } from "./browse";
import { NowCards } from "./now-cards";
import { stateLink } from "@/components/state-choices";

/** «Я» на телефоне раскладывается на три строки: так их видно сразу, без лишнего шага. */
const ME = [
  { href: "/progress", label: () => t("Прогресс"), icon: ICONS.star },
  { href: "/people", label: () => t("Друзья"), icon: ICONS.people },
  { href: "/settings", label: () => t("Настройки"), icon: ICONS.gear },
];

/**
 * «Обзор» на телефоне, как Browse в Todoist: всё, чего нет в нижнем меню, — списки дел,
 * разделы, прогресс и настройки — одним листом снизу. Закрывается переходом, свайпом вниз,
 * нажатием мимо или той же кнопкой.
 */
export function BrowseSheet() {
  const open = useBrowse();
  const still = useReducedMotion();
  const path = usePathname();
  const { state, list } = useToday();

  // Выбрал раздел или список — лист уходит. В эффекте, а не при отрисовке: закрытие меняет и
  // кнопку в нижнем меню, а чужой компонент во время своей отрисовки трогать нельзя.
  const place = `${path}|${list}`;
  const shownFor = useRef(place);
  useEffect(() => {
    if (shownFor.current === place) return;
    shownFor.current = place;
    setBrowse(false);
  }, [place]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setBrowse(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  // Разделы, которые уже стоят в нижнем меню, здесь не повторяем.
  const sections = TABS.filter(
    ({ key }) =>
      key !== "tasks" &&
      key !== "me" &&
      !state.prefs.mobileTabs.includes(key) &&
      (key !== "games" || state.prefs.pointsMode !== "tasks"),
  );
  const row = (href: string, label: string, icon: string, viewBox = "0 0 16 16") => {
    const active = isActive(href, path) && (href !== "/progress" || path === "/progress");
    return (
      <li key={href} className="row-line">
        <Link
          href={href}
          prefetch
          aria-current={active ? "page" : undefined}
          className={`flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold ${
            active ? "text-foreground" : "text-muted"
          }`}
        >
          <svg
            aria-hidden
            viewBox={viewBox}
            className={`size-5 shrink-0 ${active ? "text-primary" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth={viewBox === "0 0 16 16" ? 1.4 : 1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={icon} />
          </svg>
          <span className="flex-1 text-foreground">{label}</span>
        </Link>
      </li>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setBrowse(false)}
            data-overlay="always"
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-40 bg-shade/55 md:hidden"
          />
          <motion.aside
            aria-label={t("Обзор")}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: still ? 0 : 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            className="fixed inset-x-0 bottom-0 z-40 flex max-h-[calc(100dvh-env(safe-area-inset-top)-1.5rem)] flex-col overflow-y-auto overscroll-contain rounded-t-card bg-pane px-3 pt-2 pb-[calc(5rem+env(safe-area-inset-bottom))] shadow-2xl shadow-shade/60 [&>*]:shrink-0 md:hidden"
          >
            <SheetGrip />
            <div className="flex flex-col gap-4 pt-2">
              <NowCards />
              <div className="group-card px-1 py-2">
                <ListNav />
              </div>
              {sections.length > 0 && (
                <ul className="group-card">
                  {sections.map(({ href, label, icon }) =>
                    row(href, label, icon ?? "", "0 0 24 24"),
                  )}
                </ul>
              )}
              <ul className="group-card">
                {state.sidebar.show.archive !== "never" &&
                  row("/archive", t("Корзина"), ICONS.trash)}
                {row("/state", stateLink(state).label, stateLink(state).icon)}
                {ME.map(({ href, label, icon }) => row(href, label(), icon))}
              </ul>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

/** Ручка сверху: потянул вниз — лист закрылся. */
function SheetGrip() {
  const [start, setStart] = useState<number | null>(null);
  return (
    <div
      aria-hidden
      onTouchStart={(event) => setStart(event.touches[0]?.clientY ?? null)}
      onTouchMove={(event) => {
        const y = event.touches[0]?.clientY;
        if (start !== null && y !== undefined && y - start > 48) {
          setStart(null);
          setBrowse(false);
        }
      }}
      className="sticky top-0 z-10 -mx-3 -mt-2 grid h-7 touch-none place-items-center bg-pane"
    >
      <span className="h-1 w-9 rounded-full bg-foreground/20" />
    </div>
  );
}
