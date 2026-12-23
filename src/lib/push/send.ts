import "server-only";
import { sendNotification, WebPushError } from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

export interface PushMessage {
  kind: string;
  title: string;
  body: string;
  /** Экран, который откроется по нажатию. */
  url?: string;
  /** Сколько минут ждать телефон, который не в сети. Потом уведомление уже не нужно. */
  minutes?: number;
}

function vapidDetails() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Не заданы ключи VAPID, см. .env.example");
  }
  return { publicKey, privateKey, subject };
}

/** Шлёт push на все устройства пользователя и возвращает, сколько отправок удалось. */
export async function sendPush(
  userId: string,
  { minutes = 10, ...message }: PushMessage,
): Promise<number> {
  const db = createAdminClient();
  const devices =
    unwrap(
      await db.from("push_subscriptions").select("id, endpoint, keys").eq("user_id", userId),
    ) ?? [];
  if (devices.length === 0) return 0;
  const options = {
    vapidDetails: vapidDetails(),
    TTL: minutes * 60,
    urgency: "high" as const,
    timeout: 10_000,
  };

  const results = await Promise.all(
    devices.map(async ({ id, endpoint, keys }) => {
      try {
        await sendNotification(
          { endpoint, keys: keys as { p256dh: string; auth: string } },
          JSON.stringify(message),
          options,
        );
        return true;
      } catch (error) {
        const gone =
          error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410);
        // Устройство отписалось: подписка больше не оживёт.
        if (gone) unwrap(await db.from("push_subscriptions").delete().eq("id", id));
        else console.error("Push не отправлен", error);
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}
