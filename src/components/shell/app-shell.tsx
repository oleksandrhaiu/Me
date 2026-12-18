"use client";

import { t } from "@/lib/i18n";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { ListNav } from "@/components/today/list-nav";
import { TaskDrag } from "@/components/today/task-drag";
import { NowCards } from "./now-cards";
import { DesktopMenu } from "./desktop-menu";
import { SleepNudge } from "./sleep-nudge";
import { UpdateBanner } from "./update-banner";
import { isTaskPath } from "./task-paths";

/**
 * Сам экран, а рядом с делами ещё и колонка со списками. На компьютере они прокручиваются отдельно.
 * На телефоне колонки нет: списки и карточки «сейчас» стоят на экране дел.
 */
export function AppBody({ children }: { children: ReactNode }) {
  const onTasks = isTaskPath(usePathname());

  return (
    <>
      <TaskDrag>
        {onTasks && (
          <aside
            aria-label={t("Списки и что сейчас")}
            className="pane hidden w-72 shrink-0 flex-col gap-4 rounded-tr-card border-t border-r border-white/6 bg-pane p-5 md:flex"
          >
            <ListNav />
            <NowCards />
          </aside>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </TaskDrag>
      <OfflineBanner />
      <UpdateBanner />
      <SleepNudge />
      <DesktopMenu />
      <Alerts />
    </>
  );
}
