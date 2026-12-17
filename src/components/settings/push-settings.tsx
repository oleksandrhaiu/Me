"use client";

import { useEffect, useState } from "react";
import { inDesktopApp } from "@/lib/desktop";
import { request } from "./request";

type Status = "loading" | "app" | "unsupported" | "denied" | "off" | "on";

const BUTTON = "btn py-3";

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function readStatus(): Promise<Status> {
  if (inDesktopApp()) return "app";
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) ? "on" : "off";
}

export function PushSettings() {
  const [status, setStatus] = useState<Status>("loading");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void readStatus().then(setStatus);
  }, []);

  async function run(action: () => Promise<string | null>) {
    setPending(true);
    setMessage(null);
    try {
      setMessage(await action());
    } catch (error) {
      console.error(error);
      setMessage("Не получилось. Проверь сеть и попробуй ещё раз");
    } finally {
      setStatus(await readStatus());
      setPending(false);
    }
  }

  async function enable() {
    if ((await Notification.requestPermission()) !== "granted") return null;
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    });
    try {
      await request("POST", "/api/push", subscription);
    } catch (error) {
      // Сервер не узнал об устройстве, значит, уведомления не включены.
      await subscription.unsubscribe();
      throw error;
    }
    return "Готово, уведомления включены";
  }

  async function disable() {
    const subscription = await currentSubscription();
    if (subscription) {
      await request("DELETE", "/api/push", { endpoint: subscription.endpoint });
      await subscription.unsubscribe();
    }
    return null;
  }

  async function test() {
    const { sent } = await request<{ sent: number }>("POST", "/api/push/test");
    return sent > 0 ? `Отправлено на устройства: ${sent}` : "Ни одно устройство не приняло уведомление";
  }

  return (
    <section aria-label="Уведомления" className="flex flex-col gap-4">
      <h2 className="text-lg font-bold">Уведомления</h2>
      {status === "app" && (
        <p className="text-muted">Приходят, пока Kunzite запущен, даже если окно закрыто.</p>
      )}
      {status === "unsupported" && (
        <p className="text-muted">
          Этот браузер их не поддерживает. На iPhone нажми «Поделиться» → «На экран „Домой“» и открой
          приложение с иконки.
        </p>
      )}
      {status === "denied" && (
        <p className="text-muted">Уведомления запрещены. Разреши их в настройках браузера или телефона.</p>
      )}
      {status === "off" && (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(enable)}
          className={`${BUTTON} btn-primary`}
        >
          Включить на этом устройстве
        </button>
      )}
      {status === "on" && (
        <div className="flex gap-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(test)}
            className={`${BUTTON} flex-1`}
          >
            Проверить
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(disable)}
            className={`${BUTTON} flex-1 text-muted`}
          >
            Выключить
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
    </section>
  );
}
