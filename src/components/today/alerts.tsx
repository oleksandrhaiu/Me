"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Modal } from "@/components/modal";
import { focusSeconds } from "@/lib/rules/focus";
import type { NotificationKind } from "@/lib/rules/notifications";
import { playSound, type Sound } from "./sounds";
import { useServerNow, useToday } from "./today-provider";

const ACKNOWLEDGED = "me:acknowledged-session";
const LAST_NOTICE = "me:last-notice";

const NOTICE_SOUNDS: Partial<Record<NotificationKind, Sound>> = {
  tasks_left: "short",
  gate_open: "victory",
};

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Баннеры, звуки и сигнал конца сессии. Живёт в общем layout, поэтому слышен на любом экране. */
export function Alerts() {
  const { state, refresh, toasts, showToast: show } = useToday();
  const now = useServerNow();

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
    if (before.remaining > 0 && remaining <= 0) refresh();
  }, [session, remaining, refresh, show]);

  const { active } = state.focus;
  const focusLeft =
    active?.plannedMinutes && active.resumedAt
      ? active.plannedMinutes * 60 - focusSeconds(active, now)
      : null;
  const previousFocus = useRef<{ id: string; left: number } | null>(null);
  useEffect(() => {
    const before = previousFocus.current;
    previousFocus.current = active && focusLeft !== null ? { id: active.id, left: focusLeft } : null;
    if (!active || focusLeft === null || before?.id !== active.id) return;
    if (before.left > 0 && focusLeft <= 0) {
      show({ id: active.id, title: "Фокус завершён", body: "Сделай перерыв" }, "victory");
      refresh();
    }
  }, [active, focusLeft, refresh, show]);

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
        className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex max-w-md flex-col gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))] md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:w-88 md:px-0"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="pointer-events-auto flex items-center justify-between gap-4 rounded-control border border-white/10 bg-raised px-4 py-3 shadow-xl shadow-black/50"
            >
              <div className="min-w-0">
                <p className={`font-bold ${toast.tone === "error" ? "text-danger" : ""}`}>
                  {toast.title}
                </p>
                {toast.body && (
                  <p className={`text-sm text-muted ${toast.undo ? "truncate" : ""}`}>
                    {toast.body}
                  </p>
                )}
              </div>
              {toast.undo && (
                <button type="button" onClick={toast.undo} className="btn shrink-0 px-3 py-2 text-sm">
                  Отменить
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {ringing && (
        <Modal title="Время вышло">
          <p className="mt-2 text-muted">Запланированное время закончилось. Доиграй матч, если он идёт, и закрывай игру.</p>
          <button
            type="button"
            onClick={() => acknowledge(ringing)}
            className="btn btn-primary mt-6 w-full py-4 text-lg"
          >
            Ок
          </button>
        </Modal>
      )}
    </>
  );
}
