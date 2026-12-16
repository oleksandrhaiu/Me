"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { GamesPanel } from "@/components/today/games-panel";
import { ListNav } from "@/components/today/list-nav";
import { ModePanel } from "@/components/today/mode-panel";
import { SessionReview } from "@/components/today/session-review";
import { SleepPanel } from "@/components/today/sleep-panel";
import { CommandMenu } from "./command-menu";

/**
 * Колонка со списками, сном и играми и сам экран. На компьютере колонки
 * прокручиваются отдельно и видны всегда. На телефоне всё идёт одной лентой:
 * сначала дела, под ними сон и игры.
 */
export function AppBody({ children }: { children: ReactNode }) {
  const onToday = usePathname() === "/";

  return (
    <>
      <aside
        aria-label="Состояние дня"
        className={`${onToday ? "flex" : "hidden"} pane order-last flex-col gap-3 p-4 pt-0 md:order-none md:flex md:w-76 md:shrink-0 md:gap-4 md:border-r md:border-white/5 md:bg-pane md:p-5`}
      >
        <div className="hidden flex-col gap-3 md:flex">
          <CommandMenu />
          <ListNav />
        </div>
        <SleepPanel />
        <GamesPanel />
        <SessionReview />
        <ModePanel />
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
      <OfflineBanner />
      <Alerts />
    </>
  );
}
