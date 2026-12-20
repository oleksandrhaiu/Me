"use client";

import { useSyncExternalStore } from "react";

/**
 * Открыт ли «Обзор» на телефоне. Кнопка стоит в меню, а сам лист — рядом с делами
 * (ему нужны списки), поэтому состояние общее, вне React-дерева.
 */
let open = false;
const listeners = new Set<() => void>();

export function setBrowse(next: boolean) {
  if (open === next) return;
  open = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBrowse() {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
}
