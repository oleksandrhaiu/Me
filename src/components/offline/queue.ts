"use client";

import { useSyncExternalStore } from "react";
import { withMark, type Mark } from "@/lib/rules/offline";
import type { TodayState } from "@/lib/today/types";

const QUEUE = "me:queue";
// Номер меняется вместе с формой TodayState: старую копию новый код не прочитает.
const LAST_STATE = "me:today:8";
const EMPTY: Mark[] = [];

export const REQUEST_TIMEOUT_MS = 15_000;

const listeners = new Set<() => void>();
let snapshot: { raw: string | null; marks: Mark[] } = { raw: null, marks: EMPTY };

export function readQueue(): Mark[] {
  const raw = localStorage.getItem(QUEUE);
  if (raw !== snapshot.raw) snapshot = { raw, marks: raw ? JSON.parse(raw) : EMPTY };
  return snapshot.marks;
}

function writeQueue(marks: Mark[]) {
  if (marks.length > 0) localStorage.setItem(QUEUE, JSON.stringify(marks));
  else localStorage.removeItem(QUEUE);
  for (const listener of listeners) listener();
}

export function enqueue(mark: Mark) {
  writeQueue(withMark(readQueue(), mark));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useQueue(): Mark[] {
  return useSyncExternalStore(subscribe, readQueue, () => EMPTY);
}

/**
 * Отправляет отметки по порядку. commit получает свежее состояние дня (или null,
 * если сервер отметку отклонил) и функцию, убирающую её из очереди: так экран меняет
 * предположение на ответ сервера за один кадр. Возвращает последнюю причину отказа.
 * При обрыве связи останавливается, остальное уйдёт при следующей попытке.
 */
export async function flushQueue(
  commit: (state: TodayState | null, drop: () => void) => void,
): Promise<string | null> {
  let rejected: string | null = null;
  try {
    while (readQueue().length > 0) {
      const [{ method, path, body }] = readQueue();
      const response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      // Сессия истекла или сервер упал: отметку сохраняем до лучших времён.
      if (response.status === 401 || response.status >= 500) break;
      const result = await response.json();
      if (!response.ok) rejected = result.error;
      commit(response.ok ? result : null, () => writeQueue(readQueue().slice(1)));
    }
  } catch {
    // Нет сети.
  }
  return rejected;
}

export function saveState(state: TodayState) {
  localStorage.setItem(LAST_STATE, JSON.stringify(state));
}

export function readSavedState(): TodayState | null {
  const raw = localStorage.getItem(LAST_STATE);
  return raw ? JSON.parse(raw) : null;
}

function subscribeToNetwork(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeToNetwork,
    () => navigator.onLine,
    () => true,
  );
}

/** Стирает с устройства всё личное. Нужно при выходе из аккаунта. */
export async function clearDevice() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("me:")) localStorage.removeItem(key);
  }
  for (const listener of listeners) listener();
  if ("caches" in window) {
    for (const name of await caches.keys()) await caches.delete(name);
  }
}
