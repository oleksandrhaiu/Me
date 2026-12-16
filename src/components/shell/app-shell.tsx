"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { GamesPanel } from "@/components/today/games-panel";
import { ListNav } from "@/components/today/list-nav";
import { ModePanel } from "@/components/today/mode-panel";
import { SessionReview } from "@/components/today/session-review";
import { SleepPanel } from "@/components/today/sleep-panel";
import { AppNav } from "./app-nav";

/**
 * Каркас: панель навигации, колонка со списками, сном и играми и сам экран.
 * На компьютере колонки прокручиваются отдельно и видны всегда. На телефоне всё
 * идёт одной лентой: сначала дела, под ними сон и игры.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const onToday = usePathname() === "/";

  return (
    <div className="flex flex-col pt-[env(safe-area-inset-top)] pb-24 md:flex-row md:h-dvh md:overflow-hidden md:p-0">
      <AppNav />
      <aside
        aria-label="Состояние дня"
        className={`${onToday ? "flex" : "hidden"} order-last flex-col gap-3 p-4 pt-0 md:order-none md:flex md:w-76 md:shrink-0 md:gap-4 md:overflow-y-auto md:border-r md:border-white/5 md:bg-pane md:p-5`}
      >
        <div className="hidden md:block">
          <ListNav />
        </div>
        <SleepPanel />
        <GamesPanel />
        <SessionReview />
        <ModePanel />
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
      <OfflineBanner />
    </div>
  );
}

/** Прокручиваемая область экрана. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="screen-in p-4 md:h-full md:overflow-y-auto md:p-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </div>
  );
}

export function ScreenSkeleton({ title }: { title: string }) {
  return (
    <Screen title={title}>
      <div aria-hidden className="grid animate-pulse gap-6 lg:grid-cols-2">
        <div className="card h-96" />
        <div className="card h-96" />
      </div>
    </Screen>
  );
}
