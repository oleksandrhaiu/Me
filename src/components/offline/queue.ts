"use client";

import { useSyncExternalStore } from "react";
import type { Mark } from "@/lib/rules/offline";
import type { TodayState } from "@/lib/today/types";

const QUEUE = "me:queue";
const LAST_STATE = "me:today";
const EMPTY: Mark[] = [];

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
  writeQueue([...readQueue(), mark]);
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

let flushing: Promise<string | null> | null = null;

/**
 * Отправляет отметки по порядку. Отклонённые сервером выбрасывает и возвращает
 * последнюю причину; при обрыве связи останавливается и ждёт следующей попытки.
 */
export function flushQueue(): Promise<string | null> {
  flushing ??= (async () => {
    let rejected: string | null = null;
    while (readQueue().length > 0) {
      const [{ method, path, body }] = readQueue();
      const response = await fetch(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      // Сессия истекла или сервер упал: отметку сохраняем до лучших времён.
      if (response.status === 401 || response.status >= 500) break;
      if (!response.ok) rejected = (await response.json()).error;
      writeQueue(readQueue().slice(1));
    }
    return rejected;
  })()
    .catch(() => null)
    .finally(() => {
      flushing = null;
    });
  return flushing;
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
