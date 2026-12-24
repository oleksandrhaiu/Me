"use client";

import { t } from "@/lib/i18n";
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
import { applyMarks, isCompleting, toMark } from "@/lib/rules/offline";
import type { Optimistic } from "@/lib/rules/optimistic";
import { share } from "@/lib/rules/share";
import type { TodayState } from "@/lib/today/types";

/** Вкладка карточки привычки. */
export type HabitTab = "progress" | "setup";
import { publishPrefs } from "@/components/shell/live-prefs";
import { useLiveSettings } from "./live-settings";
import type { ListKey } from "./lists";
import { playSound, unlockAudio, type Sound } from "./sounds";
import { hasPoints } from "@/lib/rules/prefs";

const REFRESH_MS = 60_000;

const TOAST_MS = 4500;
/** Меньшее расхождение часов — это задержка сети, таймеры из-за него не двигаем. */
const CLOCK_STEP_MS = 1500;

export interface Toast {
  id: string;
  title: string;
  body?: string;
  tone?: "error";
  /** Напоминание или таймер, а не ответ на нажатие: на телефоне приходит сверху. */
  notice?: boolean;
  /** О какой задаче речь: на телефоне пишем прямо у неё (lib/rules/toast-place.ts). */
  taskId?: string;
  undo?: () => void;
  /** Кнопка «Открыть»: перейти туда, куда вещь попала. */
  open?: () => void;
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
  /** Дело, открытое в деталях. Повторный выбор закрывает его. */
  selectedId: string | null;
  select: (id: string) => void;
  openTask: (id: string | null) => void;
  /** Привычка, открытая сбоку. Открыть её — закрыть дело, и наоборот. */
  habitId: string | null;
  /** Второе — вкладка карточки: прогресс или настройка. */
  openHabit: (id: string | null, tab?: HabitTab) => void;
  habitTab: HabitTab;
  /** Несколько дел, выбранных с Cmd или Ctrl: меню действует на все. */
  picked: string[];
  setPicked: (ids: string[]) => void;
  /** Примерное серверное время для обработчиков и таймеров. */
  now: () => number;
  toasts: Toast[];
  showToast: (toast: Toast, sound?: Sound) => void;
  hideToast: (id: string) => void;
}

const TodayContext = createContext<Today | null>(null);

/** Очки в этом режиме есть. Вне провайдера — да: так показываются старые экраны. */
export function usePointsOn(): boolean {
  const today = useContext(TodayContext);
  return !today || hasPoints(today.state.prefs.pointsMode);
}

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [habitId, setHabitId] = useState<string | null>(null);
  const [habitTab, setHabitTab] = useState<HabitTab>("progress");
  const [picked, setPicked] = useState<string[]>([]);
  const openTask = useCallback((id: string | null) => {
    setSelectedId(id);
    if (id) setHabitId(null);
  }, []);
  const openHabit = useCallback((id: string | null, tab: HabitTab = "progress") => {
    setHabitId(id);
    if (id) setHabitTab(tab);
    if (id) setSelectedId(null);
  }, []);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const queue = useQueue();
  const state = useMemo(
    () => guesses.reduce((current, guess) => guess(current), applyMarks(serverState, queue)),
    [serverState, guesses, queue],
  );

  // Что сейчас на экране: send не пересоздаётся с каждым изменением дня.
  const shown = useRef(state);
  useEffect(() => {
    shown.current = state;
  }, [state]);

  const lastRequest = useRef<Promise<unknown>>(Promise.resolve());
  const inOrder = useCallback(<T,>(job: () => Promise<T>): Promise<T> => {
    const result = lastRequest.current.then(job);
    lastRequest.current = result.catch(() => {});
    return result;
  }, []);

  const showToast = useCallback((next: Toast, sound?: Sound) => {
    if (sound) playSound(sound);
    // Самой задачи на экране нет — писать у неё негде, встаёт как обычное.
    const toast =
      next.taskId && !document.querySelector(`[data-tell="${next.taskId}"]`)
        ? { ...next, taskId: undefined }
        : next;
    setToasts((current) => [...current.filter((item) => item.id !== toast.id), toast]);
    setTimeout(() => setToasts((current) => current.filter((item) => item !== toast)), TOAST_MS);
  }, []);
  const hideToast = useCallback(
    (id: string) => setToasts((current) => current.filter((item) => item.id !== id)),
    [],
  );
  const showError = useCallback(
    (title: string) => showToast({ id: `error-${title}`, title, tone: "error" }),
    [showToast],
  );

  const clock = useRef<number | null>(null);
  const syncClock = useCallback((serverTime: string) => {
    const offset = Date.parse(serverTime) - Date.now();
    const known = clock.current;
    clock.current =
      known === null || Math.abs(offset - known) > CLOCK_STEP_MS ? offset : Math.max(known, offset);
  }, []);
  const now = useCallback(() => Date.now() + (clock.current ?? 0), []);

  const accept = useCallback(
    (next: TodayState) => {
      saveState(next);
      syncClock(next.serverTime);
      setServerState((current) => share(current, next));
    },
    [syncClock],
  );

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
      // Сделал дело или привычку — отклик звуком сразу, не дожидаясь сервера. Отметки уходят
      // своей очередью, поэтому звук раньше неё.
      if (isCompleting(shown.current, method, path, body)) playSound("done");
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
          return t("Нужна сеть, попробуй ещё раз");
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

  const select = useCallback((id: string) => {
    setHabitId(null);
    setSelectedId((current) => (current === id ? null : id));
  }, []);

  useEffect(() => syncClock(initialState.serverTime), [initialState.serverTime, syncClock]);
  // Режим очков решает, что рисует сервер (раздел игр, правила): его перерисовываем тоже.
  const pointsMode = state.prefs.pointsMode;
  useLiveSettings(
    useCallback(
      (row: { points_mode?: string }) => {
        refresh();
        if (row.points_mode && row.points_mode !== pointsMode) router.refresh();
      },
      [pointsMode, refresh, router],
    ),
  );
  useEffect(() => publishPrefs(state.prefs), [state.prefs]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const firstRefresh = setTimeout(refresh);
    // В фоне тоже обновляемся: вкладка должна услышать уведомления.
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    // Касание разрешает звук, только когда палец отпустили: pointerdown хватает лишь мыши. Раньше
    // остальных (capture): отметка звучит в этом же нажатии.
    document.addEventListener("pointerdown", unlockAudio, true);
    document.addEventListener("pointerup", unlockAudio, true);
    document.addEventListener("keydown", unlockAudio);
    return () => {
      clearTimeout(firstRefresh);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
      document.removeEventListener("pointerdown", unlockAudio, true);
      document.removeEventListener("pointerup", unlockAudio, true);
      document.removeEventListener("keydown", unlockAudio);
    };
  }, [refresh]);

  // Полночь: новый день берём сразу, иначе отметка ушла бы со вчерашней датой.
  useEffect(() => {
    const left = Date.parse(serverState.closesAt) - now();
    const timer = setTimeout(refresh, Math.max(1000, left + 300));
    return () => clearTimeout(timer);
  }, [serverState.closesAt, now, refresh]);

  return (
    <TodayContext
      value={{
        state,
        send,
        act,
        refresh,
        list,
        setList,
        selectedId,
        select,
        openTask,
        habitId,
        openHabit,
        habitTab,
        picked,
        setPicked,
        now,
        toasts,
        hideToast,
        showToast,
      }}
    >
      {children}
    </TodayContext>
  );
}

/**
 * День понарошку, для страницы состояний (/states): компоненты настоящие, но на сервер ничего не уходит,
 * а нажатие меняет только то, что на экране.
 */
export function StillToday({ state: given, children }: { state: TodayState; children: ReactNode }) {
  const outer = useToday();
  const [base, setBase] = useState(given);
  const [state, setState] = useState(given);
  if (base !== given) {
    setBase(given);
    setState(given);
  }
  const send: Send = async (method, path, body, optimistic) => {
    const mark = toMark(method, path, body, state.dayDate, new Date());
    setState((current) =>
      mark ? applyMarks(current, [mark]) : (optimistic?.(current) ?? current),
    );
    return null;
  };
  const nothing = () => {};
  return (
    <TodayContext
      value={{
        ...outer,
        state,
        send,
        act: (...args) => void send(...args),
        refresh: nothing,
        selectedId: null,
        select: nothing,
        openTask: nothing,
        habitId: null,
        openHabit: nothing,
        picked: [],
        setPicked: nothing,
      }}
    >
      {children}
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
  const { state, now } = useToday();
  const [time, setTime] = useState(() => Date.parse(state.serverTime));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const current = now();
      setTime(current);
      // Следующий тик ровно на границе секунды, иначе цифры иногда перескакивают.
      timer = setTimeout(tick, 1000 - (current % 1000));
    };
    timer = setTimeout(tick);
    return () => clearTimeout(timer);
  }, [now]);

  return time;
}
