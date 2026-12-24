"use client";

import { t } from "@/lib/i18n";
import type { Person } from "@/lib/people/types";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Intro } from "@/components/intro/intro";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { ListNav } from "@/components/today/list-nav";
import { TaskDrag } from "@/components/today/task-drag";
import { PhoneSheets } from "./browse-sheet";
import { Dock } from "./dock";
import { EdgeGuard } from "./edge-guard";
import { HoldMenu } from "./hold-menu";
import { NavOrderSync } from "./nav-order";
import { NowCards } from "./now-cards";
import { DesktopMenu } from "./desktop-menu";
import { NotifyPrompt } from "./notify-prompt";
import { SleepNudge } from "./sleep-nudge";
import { UpdateBanner } from "./update-banner";
import { TimerStrip } from "./timer-strip";
import { SwipePages } from "./swipe-pages";
import { isTaskPath } from "./task-paths";
import { SideFoot } from "./side-foot";

/**
 * Сам экран, а рядом с делами ещё и колонка со списками. На компьютере они прокручиваются отдельно.
 * На телефоне колонки нет: списки — лист снизу, остальное — «Пульт» (browse-sheet.tsx).
 */
export function AppBody({ person, children }: { person: Person; children: ReactNode }) {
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
        <SwipePages>{children}</SwipePages>
      </TaskDrag>
      <PhoneSheets person={person} />
      <TimerStrip />
      <EdgeGuard />
      <HoldMenu />
      <Dock />
      <OfflineBanner />
      <UpdateBanner />
      <SleepNudge />
      <NotifyPrompt />
      <Intro />
      <DesktopMenu />
      <Alerts />
    </>
  );
}
