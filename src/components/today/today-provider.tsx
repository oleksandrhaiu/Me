"use client";

import { MotionConfig } from "motion/react";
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
import { flushSync } from "react-dom";
import {
  REQUEST_TIMEOUT_MS,
  enqueue,
  flushQueue,
  readSavedState,
  saveState,
  useQueue,
} from "@/components/offline/queue";
import { applyMarks, toMark } from "@/lib/rules/offline";
import type { Optimistic } from "@/lib/rules/optimistic";
import type { TodayState } from "@/lib/today/types";
import type { ListKey } from "./lists";
import { playSound, unlockAudio, type Sound } from "./sounds";

const REFRESH_MS = 60_000;
const TOAST_MS = 7000;

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone?: "error";
}

/** Отправляет действие на сервер. Возвращает текст ошибки или null. */
type Send = (
  method: string,
  path: string,
  body?: unknown,
  optimistic?: Optimistic,
) => Promise<string | null>;

interface Today {
  state: TodayState;
  send: Send;
  /** То же, что send, но об ошибке сообщает всплывающей плашкой. */
  act: (...args: Parameters<Send>) => void;
  refresh: () => void;
  /** Открытый список дел. Живёт здесь, чтобы не сбрасываться при смене экрана. */
  list: ListKey;
  setList: (list: ListKey) => void;
  toasts: Toast[];
  showToast: (toast: Toast, sound?: Sound) => void;
}

const TodayContext = createContext<Today | null>(null);

export function useToday(): Today {
  const today = useContext(TodayContext);
  if (!today) throw new Error("useToday вызван вне TodayProvider");
  return today;
}

/**
 * Состояние дня. Действия видны сразу: поверх последнего ответа сервера лежат
 * неотправленные отметки и предположения. Запросы идут строго по одному, поэтому
 * последний ответ всегда самый свежий.
 */
export function TodayProvider({
  initialState,
  children,
}: {
  initialState: TodayState;
  children: ReactNode;
}) {
  const router = useRouter();
  const [serverState, setServerState] = useState(initialState);
  const [guesses, setGuesses] = useState<Optimistic[]>([]);
  const [list, setList] = useState<ListKey>("today");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const queue = useQueue();
  const state = useMemo(
    () => guesses.reduce((current, guess) => guess(current), applyMarks(serverState, queue)),
    [serverState, guesses, queue],
  );

  const lastRequest = useRef<Promise<unknown>>(Promise.resolve());
  const inOrder = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const result = lastRequest.current.then(job);
    lastRequest.current = result.catch(() => {});
    return result;
  }, []);

  const showToast = useCallback((toast: Toast, sound?: Sound) => {
    if (sound) playSound(sound);
    setToasts((current) => [...current.filter((item) => item.id !== toast.id), toast]);
    setTimeout(() => setToasts((current) => current.filter((item) => item !== toast)), TOAST_MS);
  }, []);
  const showError = useCallback(
    (title: string) => showToast({ id: `error-${title}`, title, tone: "error" }),
    [showToast],
  );

  const accept = useCallback((next: TodayState) => {
    saveState(next);
    setServerState(next);
  }, []);

  const flushMarks = useCallback(
    () =>
      flushQueue((next, drop) =>
        // Ответ и очистка очереди попадают в один кадр, иначе галочка мигнёт.
        flushSync(() => {
          if (next) accept(next);
          drop();
        }),
      ),
    [accept],
  );

  const refresh = useCallback(() => {
    void inOrder(async () => {
      const rejected = await flushMarks();
      if (rejected) showError(rejected);
      try {
        const response = await fetch("/api/today", {
          cache: "no-store",
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (response.status === 401) return router.push("/login");
        if (response.ok) accept(await response.json());
      } catch {
        // Нет сети. Экран мог открыться из кэша, тогда сохранённое состояние свежее.
        const saved = readSavedState();
        if (saved) {
          setServerState((current) => (saved.serverTime > current.serverTime ? saved : current));
        }
      }
    });
  }, [accept, flushMarks, inOrder, router, showError]);

  const sendMarks = useCallback(() => {
    void inOrder(async () => {
      const rejected = await flushMarks();
      if (rejected) {
        showError(rejected);
        refresh();
      }
    });
  }, [flushMarks, inOrder, refresh, showError]);

  const send: Send = useCallback(
    async (method, path, body, optimistic) => {
      const mark = toMark(method, path, body, serverState.dayDate, new Date());
      if (mark) {
        enqueue(mark);
        sendMarks();
        return null;
      }

      if (optimistic) setGuesses((current) => [...current, optimistic]);
      const forget = () => setGuesses((current) => current.filter((item) => item !== optimistic));
      return inOrder(async () => {
        try {
          const response = await fetch(path, {
            method,
            headers: body === undefined ? undefined : { "Content-Type": "application/json" },
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          });
          const result = await response.json();
          if (response.status === 401) router.push("/login");
          if (!response.ok) {
            forget();
            refresh();
            return result.error as string;
          }
          flushSync(() => {
            accept(result);
            forget();
          });
          return null;
        } catch {
          forget();
          return "Нужна сеть, попробуй ещё раз";
        }
      });
    },
    [accept, inOrder, refresh, router, sendMarks, serverState.dayDate],
  );

  const act = useCallback(
    (...args: Parameters<Send>) => {
      void send(...args).then((error) => error && showError(error));
    },
    [send, showError],
  );

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const firstRefresh = setTimeout(refresh);
    // В фоне тоже обновляемся: вкладка должна услышать уведомления.
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    document.addEventListener("pointerdown", unlockAudio);
    document.addEventListener("keydown", unlockAudio);
    return () => {
      clearTimeout(firstRefresh);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
      document.removeEventListener("pointerdown", unlockAudio);
      document.removeEventListener("keydown", unlockAudio);
    };
  }, [refresh]);

  return (
    <TodayContext value={{ state, send, act, refresh, list, setList, toasts, showToast }}>
      <MotionConfig
        reducedMotion="user"
        transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.8 }}
      >
        {children}
      </MotionConfig>
    </TodayContext>
  );
}

/** Действие с видимым ожиданием: для форм и кнопок, исход которых решает сервер. */
export function useAction() {
  const { send } = useToday();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(...args: Parameters<Send>): Promise<boolean> {
    setPending(true);
    setError(null);
    const failure = await send(...args);
    setPending(false);
    setError(failure);
    return failure === null;
  }

  return { run, pending, error };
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
