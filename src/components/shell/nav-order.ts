"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useToday } from "@/components/today/today-provider";
import { useSidebar } from "@/components/today/use-sidebar";
import type { MobileTab } from "@/lib/rules/prefs";

/**
 * Порядок разделов в главном меню. Меню стоит вне TodayProvider (оно рисуется раньше данных дня),
 * поэтому порядок и способ его сохранить провайдер публикует сюда, как live-prefs.ts.
 */
let order: MobileTab[] | null = null;
let save: ((order: MobileTab[]) => void) | null = null;
const listeners = new Set<() => void>();

function publish(next: MobileTab[]) {
  if (order === next) return;
  order = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useNavOrder = (fallback: MobileTab[]): MobileTab[] =>
  useSyncExternalStore(
    subscribe,
    () => order ?? fallback,
    () => fallback,
  );

/** До загрузки дня сохранять некуда: порядок держится до перезагрузки. */
export function saveNavOrder(next: MobileTab[]) {
  publish(next);
  save?.(next);
}

/** Стоит внутри TodayProvider и держит меню в согласии с аккаунтом. */
export function NavOrderSync() {
  const { nav } = useToday().state.sidebar;
  const { setNav } = useSidebar();
  const latest = useRef(setNav);
  useEffect(() => {
    latest.current = setNav;
  });
  useEffect(() => publish(nav), [nav]);
  useEffect(() => {
    save = (next) => latest.current(next);
    return () => {
      save = null;
      order = null;
    };
  }, []);
  return null;
}
