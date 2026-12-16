"use client";

import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { ListNav } from "@/components/today/list-nav";
import { CommandMenu } from "./command-menu";
import { NowCards } from "./now-cards";

/**
 * Колонка со списками дел и сам экран. На компьютере они прокручиваются отдельно.
 * На телефоне колонки нет: списки и карточки «сейчас» стоят на экране дел.
 */
export function AppBody({ children }: { children: ReactNode }) {
  return (
    <>
      <aside
        aria-label="Списки и что сейчас"
        className="pane hidden w-72 shrink-0 flex-col gap-4 border-r border-white/5 bg-pane p-5 md:flex"
      >
        <CommandMenu />
        <ListNav />
        <NowCards />
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
      <OfflineBanner />
      <Alerts />
    </>
  );
}
