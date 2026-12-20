"use client";

import { useSyncExternalStore } from "react";
import type { Prefs } from "@/lib/rules/prefs";

/**
 * Настройки дня для того, что стоит вне TodayProvider (меню). Провайдер публикует сюда свои
 * prefs — и свой выбор, и пришедший с другого устройства, — меню перестраивается сразу,
 * без перезагрузки и без запроса к серверу. До первой публикации — то, что отдал сервер.
 */
let current: Prefs | null = null;
const listeners = new Set<() => void>();

export function publishPrefs(prefs: Prefs) {
  if (current === prefs) return;
  current = prefs;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLivePrefs<T extends Partial<Prefs>>(fallback: T): T | Prefs {
  return useSyncExternalStore(
    subscribe,
    () => current ?? fallback,
    () => fallback,
  );
}
