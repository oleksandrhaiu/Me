"use client";

import { t } from "@/lib/i18n";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { ListNav } from "@/components/today/list-nav";
import { TaskDrag } from "@/components/today/task-drag";
import { BrowseSheet } from "./browse-sheet";
import { Dock } from "./dock";
import { NavOrderSync } from "./nav-order";
import { NowCards } from "./now-cards";
import { DesktopMenu } from "./desktop-menu";
import { SleepNudge } from "./sleep-nudge";
import { UpdateBanner } from "./update-banner";
import { isTaskPath } from "./task-paths";
import { SideFoot } from "./side-foot";

/**
 * Сам экран, а рядом с делами ещё и колонка со списками. На компьютере они прокручиваются отдельно.
 * На телефоне колонки нет: списки и карточки «сейчас» — в «Обзоре» (browse-sheet.tsx).
 */
export function AppBody({ children }: { children: ReactNode }) {
  const onTasks = isTaskPath(usePathname());

  return (
    <>
      <NavOrderSync />
      <TaskDrag>
        {onTasks && (
          <aside
            aria-label={t("Списки и что сейчас")}
            className="pane hidden w-64 shrink-0 flex-col gap-3 rounded-tr-card border-t border-r border-foreground/6 bg-pane px-3 py-4 md:flex"
          >
            <ListNav />
            <NowCards />
            <SideFoot />
          </aside>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </TaskDrag>
      <BrowseSheet />
      <Dock />
      <OfflineBanner />
      <UpdateBanner />
      <SleepNudge />
      <DesktopMenu />
      <Alerts />
    </>
  );
}
