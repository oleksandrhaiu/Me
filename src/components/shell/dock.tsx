"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useToday } from "@/components/today/today-provider";
import { isTaskPath } from "./task-paths";

const DOCK_ID = "dock";

// Где стоит стопка: плашки ждут, пока она появится, и встают в неё порталом.
let dockNode: HTMLElement | null = null;
const listeners = new Set<() => void>();
function placeDock(node: HTMLElement | null) {
  dockNode = node;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Одна стопка для всего, что всплывает внизу: цель дня, сон, нет сети, выбранные дела и
 * уведомления. Плашки встают друг над другом и не могут перекрыться. На телефоне стопка во всю
 * ширину над меню (а у дел — и над кнопкой «+»), на компьютере — колонка справа снизу.
 * Под окнами и листами тихие плашки прячутся, уведомления остаются сверху (globals.css).
 */
export function Dock() {
  const path = usePathname();
  const onTasks = isTaskPath(path);
  const onHabits = path === "/habits";
  const { selectedId, habitId } = useToday();
  // Открытое дело на широком экране стоит колонкой справа: стопка встаёт левее.
  const beside = onTasks && Boolean(selectedId || habitId);
  // У привычек карточка справа шире раньше: с 64rem.
  const besideHabit = onHabits && Boolean(habitId);
  return (
    <div
      id={DOCK_ID}
      ref={placeDock}
      className={`pointer-events-none fixed inset-x-3 z-50 flex flex-col items-end gap-2.5 transition-[right,bottom] duration-240 ease-out md:inset-x-auto md:right-6 md:bottom-6 md:w-80 ${
        // У дел и привычек на телефоне круглая «+» справа снизу: стопка встаёт над ней. У задач под «+» ещё меню.
        path === "/"
          ? "bottom-[calc(13.25rem+env(safe-area-inset-bottom))]"
          : onTasks || onHabits
            ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))]"
            : "bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
      } ${beside ? "xl:right-[calc(28rem+1.5rem)]" : ""} ${besideHabit ? "lg:right-[calc(28rem+1.5rem)]" : ""}`}
    />
  );
}

/** Место в стопке: чем больше order, тем ниже. Тихие плашки прячутся под окнами. */
export const DOCK_ORDER = { goal: 1, sleep: 2, notify: 2, offline: 3, picked: 4, toasts: 5 } as const;

export function DockItem({
  order,
  quiet = false,
  className = "",
  children,
}: {
  order: keyof typeof DOCK_ORDER;
  quiet?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const dock = useSyncExternalStore(
    subscribe,
    () => dockNode,
    () => null,
  );
  if (!dock) return null;
  return createPortal(
    <div
      data-quiet={quiet || undefined}
      style={{ order: DOCK_ORDER[order] }}
      className={`flex w-full flex-col items-end empty:hidden ${className}`}
    >
      {children}
    </div>,
    dock,
  );
}
