"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Modal } from "@/components/modal";
import type { NotificationKind } from "@/lib/rules/notifications";
import { playSound, type Sound } from "./sounds";
import { useServerNow, useToday } from "./today-provider";

const ACKNOWLEDGED = "me:acknowledged-session";
const LAST_NOTICE = "me:last-notice";
const TOAST_MS = 8000;

const NOTICE_SOUNDS: Partial<Record<NotificationKind, Sound>> = {
  tasks_left: "short",
  gate_open: "victory",
};

interface Toast {
  id: string;
  title: string;
  body: string;
}

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Баннеры, звуки и сигнал конца сессии. Живёт в общем layout, поэтому слышен на любом экране. */
export function Alerts() {
  const { state, refresh } = useToday();
  const now = useServerNow();
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((toast: Toast, sound: Sound) => {
    playSound(sound);
    setToasts((current) => [...current.filter((item) => item.id !== toast.id), toast]);
    setTimeout(
      () => setToasts((current) => current.filter((item) => item !== toast)),
      TOAST_MS,
    );
  }, []);

  // Уведомления по расписанию приходят с сервера вместе с состоянием дня.
  useEffect(() => {
    const timer = setTimeout(() => {
      const last = localStorage.getItem(LAST_NOTICE) ?? "";
      const fresh = state.notices.filter((notice) => notice.sentAt > last);
      if (fresh.length === 0) return;
      localStorage.setItem(LAST_NOTICE, fresh[fresh.length - 1].sentAt);
      for (const notice of fresh) show(notice, NOTICE_SOUNDS[notice.kind] ?? "soft");
    });
    return () => clearTimeout(timer);
  }, [state.notices, show]);

  // Предупреждения за 10 и 2 минуты: срабатывают, когда таймер пересекает отметку.
  const { session, expiredSession } = state;
  const remaining = session ? Date.parse(session.endsAt) - now : null;
  const previous = useRef<{ id: string; remaining: number } | null>(null);
  useEffect(() => {
    if (!session || remaining === null) {
      previous.current = null;
      return;
    }
    const before = previous.current;
    previous.current = { id: session.id, remaining };
    if (before?.id !== session.id) return;
    for (const minutes of [10, 2]) {
      const mark = minutes * 60_000;
      if (before.remaining > mark && remaining <= mark && remaining > 0) {
        show(
          { id: `${session.id}-${minutes}`, title: `Осталось минут: ${minutes}`, body: "Заканчивай игру" },
          "short",
        );
      }
    }
    if (before.remaining > 0 && remaining <= 0) void refresh();
  }, [session, remaining, refresh, show]);

  // На сервере "": до загрузки страницы сигнал не показываем.
  const [justAcknowledged, setJustAcknowledged] = useState<string | null>(null);
  const acknowledged = useSyncExternalStore(
    subscribeToStorage,
    () => localStorage.getItem(ACKNOWLEDGED) ?? "none",
    () => "",
  );
  const overId = remaining !== null && remaining <= 0 ? session?.id : expiredSession?.id;
  const ringing =
    overId && acknowledged && overId !== acknowledged && overId !== justAcknowledged
      ? overId
      : null;

  useEffect(() => {
    if (ringing) return playSound("alarm", true);
  }, [ringing]);

  function acknowledge(id: string) {
    localStorage.setItem(ACKNOWLEDGED, id);
    setJustAcknowledged(id);
  }

  return (
    <>
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 mx-auto flex max-w-md flex-col gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="rounded-control border border-white/10 bg-surface px-4 py-3 shadow-lg shadow-black/40"
          >
            <p className="font-bold">{toast.title}</p>
            <p className="text-sm text-muted">{toast.body}</p>
          </div>
        ))}
      </div>
      {ringing && (
        <Modal title="Время вышло">
          <p className="mt-2 text-muted">Игровой сеанс закончен. Закрывай игру.</p>
          <button
            type="button"
            onClick={() => acknowledge(ringing)}
            className="mt-6 w-full rounded-control bg-primary px-4 py-4 text-lg font-bold text-background"
          >
            Ок
          </button>
        </Modal>
      )}
    </>
  );
}
