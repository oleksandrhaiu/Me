"use client";

import { useEffect, useState } from "react";

type Status = "loading" | "unsupported" | "denied" | "off" | "on";

const BUTTON = "rounded-control px-4 py-3 font-bold transition active:scale-[0.98] disabled:opacity-60";

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

async function readStatus(): Promise<Status> {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) ? "on" : "off";
}

async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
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
      await call("POST", "/api/push", subscription);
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
      await call("DELETE", "/api/push", { endpoint: subscription.endpoint });
      await subscription.unsubscribe();
    }
    return null;
  }

  async function test() {
    const { sent } = await call("POST", "/api/push/test");
    return sent > 0 ? `Отправлено на устройства: ${sent}` : "Ни одно устройство не приняло уведомление";
  }

  return (
    <section aria-label="Уведомления" className="card flex flex-col gap-4 p-6">
      <h2 className="text-lg font-bold">Уведомления</h2>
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
          className={`${BUTTON} bg-primary text-background`}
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
            className={`${BUTTON} flex-1 bg-white/10`}
          >
            Проверить
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(disable)}
            className={`${BUTTON} flex-1 bg-white/5 text-muted`}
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
