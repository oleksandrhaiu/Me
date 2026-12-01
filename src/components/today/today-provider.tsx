"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  enqueue,
  flushQueue,
  readQueue,
  readSavedState,
  saveState,
  useQueue,
} from "@/components/offline/queue";
import { applyMarks, toMark } from "@/lib/rules/offline";
import type { TodayState } from "@/lib/today/types";
import { unlockAudio } from "./sounds";

const REFRESH_MS = 60_000;

export type Send = (method: string, path: string, body?: unknown) => Promise<boolean>;

interface Today {
  state: TodayState;
  error: string | null;
  pending: boolean;
  send: Send;
  refresh: () => Promise<void>;
}

const TodayContext = createContext<Today | null>(null);

export function useToday(): Today {
  const today = useContext(TodayContext);
  if (!today) throw new Error("useToday вызван вне TodayProvider");
  return today;
}

/** Состояние дня с сервера: обновляется после действий, раз в минуту и при возврате на экран. */
export function TodayProvider({
  initialState,
  children,
}: {
  initialState: TodayState;
  children: ReactNode;
}) {
  const router = useRouter();
  const [serverState, setServerState] = useState(initialState);
  const queue = useQueue();
  const state = useMemo(() => applyMarks(serverState, queue), [serverState, queue]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Ответ фонового обновления не должен затирать результат более нового действия.
  const latestRequest = useRef(0);

  const accept = useCallback((next: TodayState) => {
    saveState(next);
    setServerState(next);
  }, []);

  const refresh = useCallback(async () => {
    if (readQueue().length > 0) {
      const rejected = await flushQueue();
      if (rejected) setError(rejected);
    }
    const request = ++latestRequest.current;
    try {
      const response = await fetch("/api/today", { cache: "no-store" });
      if (response.status === 401) return router.push("/login");
      if (!response.ok) return;
      const next: TodayState = await response.json();
      if (request === latestRequest.current) accept(next);
    } catch {
      // Нет сети. Экран мог открыться из кэша, тогда сохранённое состояние свежее.
      const saved = readSavedState();
      if (saved) {
        setServerState((current) => (saved.serverTime > current.serverTime ? saved : current));
      }
    }
  }, [accept, router]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const firstRefresh = setTimeout(() => void refresh());
    // В фоне тоже обновляемся: вкладка должна услышать уведомления.
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    document.addEventListener("pointerdown", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
    return () => {
      clearTimeout(firstRefresh);
      clearInterval(timer);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("pointerdown", unlockAudio);
      document.removeEventListener("keydown", unlockAudio);
    };
  }, [refresh]);

  const send: Send = useCallback(
    async (method, path, body) => {
      const mark = toMark(method, path, body, serverState.dayDate, new Date());
      // Пока очередь не пуста, новые отметки встают в её конец, чтобы не нарушить порядок.
      if (mark && (!navigator.onLine || readQueue().length > 0)) {
        enqueue(mark);
        setError(null);
        if (navigator.onLine) void refresh();
        return true;
      }

      const request = ++latestRequest.current;
      setPending(true);
      setError(null);
      try {
        const response = await fetch(path, {
          method,
          headers: body === undefined ? undefined : { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        if (response.status === 401) {
          router.push("/login");
          return false;
        }
        const result = await response.json();
        if (!response.ok) {
          setError(result.error);
          void refresh();
          return false;
        }
        if (request === latestRequest.current) accept(result);
        return true;
      } catch {
        if (mark) {
          enqueue(mark);
          return true;
        }
        setError("Нужна сеть, попробуй ещё раз");
        return false;
      } finally {
        setPending(false);
      }
    },
    [accept, refresh, router, serverState.dayDate],
  );

  return (
    <TodayContext value={{ state, error, pending, send, refresh }}>{children}</TodayContext>
  );
}

/** Текущее серверное время. Часы устройства дают только ход, а не само время. */
export function useServerNow(): number {
  const { serverTime } = useToday().state;
  const [now, setNow] = useState(() => Date.parse(serverTime));

  useEffect(() => {
    const offset = Date.parse(serverTime) - Date.now();
    const timer = setInterval(() => setNow(Date.now() + offset), 1000);
    return () => clearInterval(timer);
  }, [serverTime]);

  return now;
}
