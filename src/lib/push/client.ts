import { request } from "@/components/settings/request";
import { inDesktopApp } from "@/lib/desktop";

/** Пуш на этом устройстве. app — приложение для Mac и Windows, оно показывает уведомления само. */
export type PushStatus = "app" | "unsupported" | "denied" | "off" | "on";

/** Здесь уведомления включали: если браузер потеряет подписку, вернём её сами. */
const WANTED = "me:push";
const SYNCED = "me:push-synced";
const SYNC_MS = 24 * 60 * 60_000;

async function currentSubscription() {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function pushStatus(): Promise<PushStatus> {
  if (inDesktopApp()) return "app";
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return "unsupported";
  }
  if (Notification.permission === "denied") return "denied";
  return (await currentSubscription()) ? "on" : "off";
}

async function subscribe() {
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
  localStorage.setItem(WANTED, "on");
}

/** Спрашивает разрешение и подключает устройство. Вызывать прямо в нажатии: иначе Safari не спросит. */
export async function enablePush(): Promise<boolean> {
  if (inDesktopApp()) return true;
  if ((await Notification.requestPermission()) !== "granted") return false;
  await subscribe();
  return true;
}

export async function disablePush() {
  localStorage.removeItem(WANTED);
  const subscription = await currentSubscription();
  if (!subscription) return;
  await request("DELETE", "/api/push", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

/** Раз в день сверяет устройство с сервером: подписки пропадают после обновлений и смены аккаунта. */
export async function syncPush() {
  if ((await pushStatus()) === "app" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  if (Date.now() - Number(localStorage.getItem(SYNCED) ?? 0) < SYNC_MS) return;
  const subscription = await currentSubscription();
  if (subscription) {
    await request("POST", "/api/push", subscription);
    localStorage.setItem(WANTED, "on");
  } else if (localStorage.getItem(WANTED)) await subscribe();
  localStorage.setItem(SYNCED, String(Date.now()));
}
