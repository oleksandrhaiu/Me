"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { formatCountdown } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { useInstalled } from "@/components/use-installed";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { focusSeconds } from "@/lib/rules/focus";
import { withFocusPaused, withFocusResumed } from "@/lib/rules/optimistic";
import { TABS } from "./app-nav";
import { DockItem } from "./dock";

type Href = "/games" | "/focus";

/**
 * Идёт фокус или игра — время видно в любом другом разделе, нажал и вернулся. На телефоне это полоска над
 * нижним меню, «+» и плашки поднимаются на --strip. На компьютере — плашка в самом низу стопки справа.
 */
export function TimerStrip() {
  const { state } = useToday();
  const phone = useMedia(PHONE, false);
  const path = usePathname();
  const href: Href | null = state.session ? "/games" : state.focus.active ? "/focus" : null;
  const shown = href !== null && path !== href;
  const strip = shown && phone;

  useEffect(() => {
    if (!strip) return;
    const { style } = document.documentElement;
    style.setProperty("--strip", "3rem");
    return () => void style.removeProperty("--strip");
  }, [strip]);

  return (
    <>
      <AnimatePresence>{strip && <Strip key={href} href={href} />}</AnimatePresence>
      {!phone && (
        <DockItem order="timer" quiet>
          <AnimatePresence>{shown && <Card key={href} href={href} />}</AnimatePresence>
        </DockItem>
      )}
    </>
  );
}

/** Что идёт, сколько осталось и какая часть прошла. У секундомера части нет. */
function useTimer(href: Href) {
  const { state } = useToday();
  const now = useServerNow();
  const { session } = state;
  const { active } = state.focus;
  const tab = TABS.find((item) => item.href === href);
  const icon = tab?.icon ?? "";
  if (href === "/games" && session) {
    const [start, end] = [Date.parse(session.startedAt), Date.parse(session.endsAt)];
    return {
      icon,
      title: t("Идёт игра"),
      time: formatCountdown(end - now),
      part: clamp((now - start) / Math.max(1, end - start)),
      paused: false,
    };
  }
  if (!active) return { icon, title: tab?.label ?? "", time: "", part: null, paused: false };
  const passed = focusSeconds(active, now);
  const planned = active.plannedMinutes === null ? null : active.plannedMinutes * 60;
  const task = state.tasks.find(({ id }) => id === active.taskId);
  return {
    icon,
    title: task?.title ?? active.title ?? tab?.label ?? "",
    time: formatCountdown((planned === null ? passed : planned - passed) * 1000),
    part: planned === null ? null : clamp(passed / planned),
    paused: active.resumedAt === null,
  };
}

const clamp = (part: number) => Math.min(1, Math.max(0, part));

const TabMark = ({ icon, className }: { icon: string; className: string }) => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={icon} />
  </svg>
);

/** Компьютер: кольцо, время и пауза, не уходя со своего экрана. */
function Card({ href }: { href: Href }) {
  const { act } = useToday();
  const now = useServerNow();
  const { icon, title, time, part, paused } = useTimer(href);
  const pause = paused ? t("Продолжить") : t("Пауза");
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16, transition: { duration: 0.16 } }}
      className="pointer-events-auto flex max-w-full items-center rounded-full bg-raised p-1.5 shadow-xl ring-1 shadow-shade/40 ring-foreground/8 ring-inset"
    >
      <Link
        href={href}
        prefetch
        className="flex min-w-0 items-center gap-3 rounded-full pr-3 transition-colors hover:bg-foreground/8"
      >
        <span className="relative grid size-10 shrink-0 place-items-center">
          <svg aria-hidden viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" fill="none">
            <circle cx="20" cy="20" r="18" strokeWidth="3" className="stroke-foreground/10" />
            {part !== null && (
              <circle
                cx="20"
                cy="20"
                r="18"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={1 - part}
                className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-linear"
              />
            )}
          </svg>
          <TabMark icon={icon} className={`size-4.5 ${paused ? "text-muted" : "text-primary"}`} />
        </span>
        <span className="min-w-0">
          <span className={`block leading-5 font-bold tabular-nums ${paused ? "text-muted" : ""}`}>
            {time}
          </span>
          <span className="block max-w-40 truncate text-xs text-muted">{title}</span>
        </span>
      </Link>
      {href === "/focus" && (
        <button
          type="button"
          aria-label={pause}
          title={pause}
          onClick={() =>
            paused
              ? act("POST", "/api/focus", { action: "resume" }, withFocusResumed(now))
              : act("POST", "/api/focus", { action: "pause" }, withFocusPaused(now))
          }
          className="icon-btn shrink-0 rounded-full"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-4" fill="currentColor">
            <path
              d={
                paused
                  ? "M4.5 2.6v10.8c0 .5.5.8.9.5l8.2-5.4a.6.6 0 0 0 0-1L5.4 2.1c-.4-.3-.9 0-.9.5Z"
                  : "M4.5 3h2v10h-2zM9.5 3h2v10h-2z"
              }
            />
          </svg>
        </button>
      )}
    </motion.div>
  );
}

function Strip({ href }: { href: Href }) {
  const installed = useInstalled();
  const { icon, title, time, part, paused } = useTimer(href);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20, transition: { duration: 0.16 } }}
      className="fixed inset-x-2 bottom-[calc(4rem+max(0.5rem,env(safe-area-inset-bottom)))] z-20 md:hidden"
    >
      <Link
        href={href}
        prefetch
        replace={installed}
        className="relative flex h-11 items-center gap-3 overflow-hidden rounded-full bg-raised px-4 text-sm shadow-lg ring-1 shadow-shade/30 ring-foreground/8 ring-inset active:scale-99"
      >
        {part !== null && (
          <span
            aria-hidden
            style={{ scale: `${part} 1` }}
            className="absolute inset-0 origin-left bg-primary/15 transition-[scale] duration-1000 ease-linear"
          />
        )}
        <TabMark icon={icon} className="relative size-5 shrink-0 text-primary" />
        <span className="relative min-w-0 flex-1 truncate font-semibold">{title}</span>
        {paused && <span className="relative text-muted">{t("Пауза")}</span>}
        <span className="relative font-bold tabular-nums">{time}</span>
      </Link>
    </motion.div>
  );
}
