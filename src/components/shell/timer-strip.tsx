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
import { TABS } from "./app-nav";

/**
 * Идёт фокус или игра — на телефоне время видно в любом разделе: полоска над нижним меню, нажал и
 * вернулся. В самом разделе её нет. Пока она стоит, «+» и плашки поднимаются на --strip.
 */
export function TimerStrip() {
  const { state } = useToday();
  const phone = useMedia(PHONE, false);
  const path = usePathname();
  const { session } = state;
  const { active } = state.focus;
  const href = session ? "/games" : active ? "/focus" : null;
  const shown = phone && href !== null && path !== href;

  useEffect(() => {
    if (!shown) return;
    const { style } = document.documentElement;
    style.setProperty("--strip", "3rem");
    return () => void style.removeProperty("--strip");
  }, [shown]);

  return <AnimatePresence>{shown && <Strip key={href} href={href} />}</AnimatePresence>;
}

function Strip({ href }: { href: "/games" | "/focus" }) {
  const { state } = useToday();
  const now = useServerNow();
  const installed = useInstalled();
  const { session } = state;
  const { active } = state.focus;
  const tab = TABS.find((item) => item.href === href);

  let title: string = tab?.label ?? "";
  let time = "";
  let part: number | null = null;
  let paused = false;
  if (href === "/games" && session) {
    const [start, end] = [Date.parse(session.startedAt), Date.parse(session.endsAt)];
    title = t("Идёт игра");
    time = formatCountdown(end - now);
    part = (now - start) / Math.max(1, end - start);
  } else if (active) {
    const passed = focusSeconds(active, now);
    const planned = active.plannedMinutes === null ? null : active.plannedMinutes * 60;
    const task = state.tasks.find(({ id }) => id === active.taskId);
    title = task?.title ?? active.title ?? title;
    time = formatCountdown((planned === null ? passed : planned - passed) * 1000);
    part = planned === null ? null : passed / planned;
    paused = active.resumedAt === null;
  }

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
            style={{ scale: `${Math.min(1, Math.max(0, part))} 1` }}
            className="absolute inset-0 origin-left bg-primary/15 transition-[scale] duration-1000 ease-linear"
          />
        )}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="relative size-5 shrink-0 text-primary"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={tab?.icon ?? ""} />
        </svg>
        <span className="relative min-w-0 flex-1 truncate font-semibold">{title}</span>
        {paused && <span className="relative text-muted">{t("Пауза")}</span>}
        <span className="relative font-bold tabular-nums">{time}</span>
      </Link>
    </motion.div>
  );
}
