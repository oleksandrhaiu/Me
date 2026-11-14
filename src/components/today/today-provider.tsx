"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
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
  const [state, setState] = useState(initialState);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Ответ фонового обновления не должен затирать результат более нового действия.
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const response = await fetch("/api/today", { cache: "no-store" });
      if (response.status === 401) return router.push("/login");
      if (!response.ok) return;
      const next: TodayState = await response.json();
      if (request === latestRequest.current) setState(next);
    } catch {
      // Нет сети: остаётся последнее известное состояние.
    }
  }, [router]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    // В фоне тоже обновляемся: вкладка должна услышать уведомления.
    const timer = setInterval(() => void refresh(), REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("pointerdown", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("pointerdown", unlockAudio);
      document.removeEventListener("keydown", unlockAudio);
    };
  }, [refresh]);

  const send: Send = useCallback(
    async (method, path, body) => {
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
        if (request === latestRequest.current) setState(result);
        return true;
      } catch {
        setError("Нужна сеть, попробуй ещё раз");
        return false;
      } finally {
        setPending(false);
      }
    },
    [refresh, router],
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
