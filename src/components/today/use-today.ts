"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { TodayState } from "@/lib/today/types";

const REFRESH_MS = 60_000;

export type Send = (method: string, path: string, body?: unknown) => Promise<boolean>;

/** Состояние дня с сервера: обновляется после действий, раз в минуту и при возврате на экран. */
export function useToday(initialState: TodayState) {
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
    const timer = setInterval(onVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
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

  return { state, error, pending, send };
}
