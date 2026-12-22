"use client";

import { t } from "@/lib/i18n";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { REQUEST_TIMEOUT_MS } from "@/components/offline/queue";
import { share } from "@/lib/rules/share";

interface Entry {
  data?: unknown;
  error?: string;
}

const EMPTY: Entry = {};
const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();

function put(path: string, entry: Entry) {
  entries.set(path, entry);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Запрос к серверу. Ошибка приходит готовым текстом. */
export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ data: T; error: null } | { data: null; error: string }> {
  try {
    const response = await fetch(path, {
      method,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const result = await response.json();
    return response.ok ? { data: result, error: null } : { data: null, error: result.error };
  } catch {
    return { data: null, error: t("Нужна сеть, попробуй ещё раз") };
  }
}

export async function reload(path: string) {
  const { data, error } = await request("GET", path);
  const known = entries.get(path)?.data;
  put(path, error === null ? { data: share(known, data) } : { data: known, error });
}

/** Меняет загруженное сразу, не дожидаясь сервера. Правду потом принесёт reload. */
export function patchRemote<T>(path: string, change: (data: T) => T) {
  const entry = entries.get(path);
  if (entry?.data !== undefined) put(path, { data: change(entry.data as T) });
}

/** Перечитывает всё загруженное, чей адрес начинается так. */
export const reloadAll = (prefix: string) =>
  Promise.all([...entries.keys()].filter((path) => path.startsWith(prefix)).map(reload));

/** Чужие записи не должны остаться в памяти после выхода. */
export function forgetRemote() {
  entries.clear();
  for (const listener of listeners) listener();
}

/**
 * Данные с сервера: сначала показывает то, что уже было, потом свежее.
 * Пока вкладка открыта, обновляет их раз в everyMs. path null — пока ничего не нужно.
 */
export function useRemote<T>(path: string | null, everyMs = 0) {
  const entry = useSyncExternalStore(
    subscribe,
    () => (path !== null && entries.get(path)) || EMPTY,
    () => EMPTY,
  );
  useEffect(() => {
    if (path === null) return;
    const load = () => {
      if (document.visibilityState === "visible") void reload(path);
    };
    load();
    const timer = everyMs ? setInterval(load, everyMs) : undefined;
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", load);
    };
  }, [path, everyMs]);

  return {
    data: entry.data as T | undefined,
    error: entry.error,
    reload: useCallback(async () => {
      if (path !== null) await reload(path);
    }, [path]),
  };
}
