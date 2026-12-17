"use client";

import { useCallback, useSyncExternalStore } from "react";

const CHANGED = "me:saved";

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
};

/** Текст, который браузер помнит на этом устройстве. null — ещё не записан. */
export function useSavedText(key: string): [string | null, (value: string) => void] {
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key),
    () => null,
  );
  const save = useCallback(
    (value: string) => {
      localStorage.setItem(key, value);
      window.dispatchEvent(new Event(CHANGED));
    },
    [key],
  );
  return [saved, save];
}

/** Переключатель, который помнит браузер. */
export function useSaved(key: string, initial: boolean): [boolean, (value: boolean) => void] {
  const [saved, save] = useSavedText(key);
  const set = useCallback((value: boolean) => save(value ? "1" : "0"), [save]);
  return [saved === null ? initial : saved === "1", set];
}
