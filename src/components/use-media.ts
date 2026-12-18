"use client";

import { useSyncExternalStore } from "react";

/**
 * Совпадает ли медиазапрос сейчас. На сервере — fallback: так разметка совпадает с первым
 * показом на компьютере, а телефон перерисуется сразу после загрузки.
 */
export function useMedia(query: string, fallback = true): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

/** Ширина телефона: нижнее меню, списки дел сбоку, добавление снизу. */
export const PHONE = "(max-width: 47.99rem)";
