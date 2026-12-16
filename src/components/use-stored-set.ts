"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const CHANGED = "me:stored";

/** Набор строк, который помнит это устройство: например, свёрнутые папки. */
export function useStoredSet(key: string): [Set<string>, (item: string) => void] {
  const text = useSyncExternalStore(
    useCallback((onChange) => {
      window.addEventListener("storage", onChange);
      window.addEventListener(CHANGED, onChange);
      return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener(CHANGED, onChange);
      };
    }, []),
    () => localStorage.getItem(key) ?? "",
    () => "",
  );
  const items = useMemo(() => new Set(text.split(",").filter(Boolean)), [text]);
  const toggle = useCallback(
    (item: string) => {
      const next = new Set((localStorage.getItem(key) ?? "").split(",").filter(Boolean));
      if (!next.delete(item)) next.add(item);
      localStorage.setItem(key, [...next].join());
      window.dispatchEvent(new Event(CHANGED));
    },
    [key],
  );
  return [items, toggle];
}
