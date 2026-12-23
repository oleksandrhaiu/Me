"use client";

import { useSyncExternalStore } from "react";

/** Листы телефона: «Обзор» с разделами списки задач и настройка привычек над нижним меню, поиск — на весь экран. */
export type Sheet = "browse" | "lists" | "habits" | "search";

/**
 * Какой лист открыт на телефоне. «Обзор» открывает кнопка в меню, списки — капсула с «+», а сами
 * листы стоят рядом с делами, поэтому состояние общее, вне React-дерева.
 */
let open: Sheet | null = null;
/** Лист ещё на экране: открыт или уезжает. Всё это время меню остаётся над ним. */
let onScreen = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

export function setSheet(next: Sheet | null) {
  if (open === next) return;
  open = next;
  if (next) onScreen = true;
  tell();
}

/** Лист уехал до конца. */
export function sheetGone() {
  if (open || !onScreen) return;
  onScreen = false;
  tell();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useSheet = () =>
  useSyncExternalStore(
    subscribe,
    () => open,
    () => null,
  );

export const useSheetOnScreen = () =>
  useSyncExternalStore(
    subscribe,
    () => onScreen,
    () => false,
  );
