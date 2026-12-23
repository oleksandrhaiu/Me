"use client";

import { t } from "@/lib/i18n";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Modal } from "@/components/modal";
import { notifyDesktop, setDesktopTimer } from "@/lib/desktop";
import { focusSeconds } from "@/lib/rules/focus";
import { isQuiet } from "@/lib/rules/notify-prefs";
import { zonedClock } from "@/lib/rules/time";
import type { NotificationKind } from "@/lib/rules/notifications";
import { formatDuration } from "./format";
import { playSound, type Sound } from "./sounds";
import { Toasts } from "./toasts";
import { useServerNow, useToday, type Toast } from "./today-provider";

const ACKNOWLEDGED = "me:acknowledged-session";
const LAST_NOTICE = "me:last-notice";

const NOTICE_SOUNDS: Partial<Record<NotificationKind, Sound>> = {
  gate_open: "victory",
};
/** Про конец игры здесь скажут точнее: таймер в браузере и окно «Время вышло». */
const SHOWN_HERE: NotificationKind[] = [
  "session_10",
  "session_2",
  "session_end",
];

function subscribeToStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Баннеры, звуки и сигнал конца сессии. Живёт в общем layout, поэтому слышен на любом экране. */
export function Alerts() {
  const { state, refresh, showToast, now: serverNow } = useToday();
  const now = useServerNow();
  // В тихие часы системных уведомлений нет, плашки в самом приложении остаются.
  const { notify } = state.prefs;
  const { timeZone } = state;
  const isSilent = useCallback(
    () =>
      isQuiet(zonedClock(new Date(serverNow()), timeZone).slice(0, 5), notify),
    [serverNow, timeZone, notify],
  );
  const show = useCallback(
    (toast: Toast, sound: Sound) => {
      showToast({ ...toast, notice: true }, sound);
      if (!isSilent()) notifyDesktop(toast.title, toast.body);
    },
    [showToast, isSilent],
  );

  // Уведомления по расписанию приходят с сервера вместе с состоянием дня.
  useEffect(() => {
    const timer = setTimeout(() => {
      const last = localStorage.getItem(LAST_NOTICE) ?? "";
      const fresh = state.notices.filter((notice) => notice.sentAt > last);
      if (fresh.length === 0) return;
      localStorage.setItem(LAST_NOTICE, fresh[fresh.length - 1].sentAt);
      for (const notice of fresh) {
        if (!SHOWN_HERE.includes(notice.kind))
          show(notice, NOTICE_SOUNDS[notice.kind] ?? "soft");
      }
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
      if (
        notify.session &&
        before.remaining > mark &&
        remaining <= mark &&
        remaining > 0
      ) {
        show(
          {
            id: `${session.id}-${minutes}`,
            title: t("Осталось {0}", formatDuration(minutes)),
            body: t("Пора закругляться"),
          },
          "short",
        );
      }
    }
    if (before.remaining > 0 && remaining <= 0) refresh();
  }, [session, remaining, refresh, show, notify.session]);

  const { active } = state.focus;
  const focusLeft =
    active?.plannedMinutes && active.resumedAt
      ? active.plannedMinutes * 60 - focusSeconds(active, now)
      : null;
  const previousFocus = useRef<{ id: string; left: number } | null>(null);
  useEffect(() => {
    const before = previousFocus.current;
    previousFocus.current =
      active && focusLeft !== null ? { id: active.id, left: focusLeft } : null;
    if (!active || focusLeft === null || before?.id !== active.id) return;
    if (before.left > 0 && focusLeft <= 0) {
      if (notify.focus) {
        show(
          {
            id: active.id,
            title: t("Фокус завершён"),
            body: t("Сделай перерыв"),
          },
          "victory",
        );
      }
      refresh();
    }
  }, [active, focusLeft, refresh, show, notify.focus]);

  // Таймер в приложении: строка меню на Mac, панель задач на Windows. Дальше он идёт сам, новое время шлём, только когда что-то поменялось.
  const endsAt = session?.endsAt;
  useEffect(() => {
    if (endsAt) {
      setDesktopTimer({
        seconds: (Date.parse(endsAt) - serverNow()) / 1000,
        down: true,
      });
    } else if (active?.resumedAt) {
      const passed = focusSeconds(active, serverNow());
      const planned = active.plannedMinutes;
      setDesktopTimer({
        seconds: planned ? planned * 60 - passed : passed,
        down: planned !== null,
      });
    } else {
      setDesktopTimer(null);
    }
  }, [endsAt, active, serverNow]);

  // На сервере "": до загрузки страницы сигнал не показываем.
  const [justAcknowledged, setJustAcknowledged] = useState<string | null>(null);
  const acknowledged = useSyncExternalStore(
    subscribeToStorage,
    () => localStorage.getItem(ACKNOWLEDGED) ?? "none",
    () => "",
  );
  const overId =
    remaining !== null && remaining <= 0 ? session?.id : expiredSession?.id;
  const ringing =
    overId &&
    acknowledged &&
    overId !== acknowledged &&
    overId !== justAcknowledged
      ? overId
      : null;

  useEffect(() => {
    if (ringing) return playSound("alarm", true);
  }, [ringing]);
  const tellEnd = Boolean(ringing) && notify.sessionEnd;
  useEffect(() => {
    if (tellEnd && !isSilent()) {
      notifyDesktop(t("Время вышло"), t("Если идёт матч, доиграй и закрывай"));
    }
    // Говорим один раз, когда время вышло: смена настроек повторять это не должна.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tellEnd]);

  function acknowledge(id: string) {
    localStorage.setItem(ACKNOWLEDGED, id);
    setJustAcknowledged(id);
  }

  return (
    <>
      <Toasts />
      {ringing && (
        <Modal title={t("Время вышло")}>
          <p className="mt-2 text-muted">
            {t("Если идёт матч, доиграй и закрывай.")}
          </p>
          <button
            type="button"
            onClick={() => acknowledge(ringing)}
            className="btn btn-primary mt-6 w-full py-4 text-lg"
          >
            {t("Ок")}
          </button>
        </Modal>
      )}
    </>
  );
}
