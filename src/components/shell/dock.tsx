"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHabitPanel } from "@/components/habits/use-habit-panel";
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
  const { selectedId } = useToday();
  const habits = useHabitPanel();
  // Открытая карточка задачи или привычки стоит справа, на планшете — поверх списка: стопка встаёт левее,
  // иначе закрыла бы её нижние кнопки.
  const beside = (onTasks && Boolean(selectedId)) || ((onTasks || onHabits) && habits);
  const corner = usePhoneCorner();
  return (
    <div
      id={DOCK_ID}
      ref={placeDock}
      className={`pointer-events-none fixed inset-x-3 z-50 flex flex-col items-end gap-2.5 transition-[right,bottom] duration-240 ease-out md:inset-x-auto md:right-6 md:bottom-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.5rem))] md:w-80 ${
        // У дел и привычек на телефоне «+» справа снизу: стопка встаёт над ней, а под открытой
        // карточкой, где «+» нет, — сразу над панелью карточки.
        {
          tasks: "bottom-[calc(9.5rem+var(--strip,0px)+env(safe-area-inset-bottom))]",
          habits: "bottom-[calc(9.5rem+var(--strip,0px)+env(safe-area-inset-bottom))]",
          card: "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
          none: "bottom-[calc(5.25rem+var(--strip,0px)+env(safe-area-inset-bottom))]",
        }[corner]
      } ${beside ? "md:right-[calc(28rem+1rem)] md:max-w-[calc(100vw-30rem)]" : ""}`}
    />
  );
}

/** Что на телефоне в правом нижнем углу: капсула «☰ +» задач или привычек, открытая карточка или ничего. */
export function usePhoneCorner(): "tasks" | "habits" | "card" | "none" {
  const path = usePathname();
  const { state, selectedId } = useToday();
  const habits = useHabitPanel();
  if (path !== "/" && path !== "/habits") return "none";
  // Удалённая задача ещё может числиться открытой, но карточки уже нет.
  const task =
    path === "/" && state.tasks.some(({ id, archived }) => id === selectedId && !archived);
  if (task || habits) return "card";
  return path === "/" ? "tasks" : "habits";
}

/** Место в стопке: чем больше order, тем ниже. Тихие плашки прячутся под окнами. */
export const DOCK_ORDER = {
  goal: 1,
  sleep: 2,
  notify: 2,
  offline: 3,
  picked: 4,
  toasts: 5,
  // Стоит, пока идёт фокус или игра: остальное всплывает над ним.
  timer: 6,
} as const;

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
