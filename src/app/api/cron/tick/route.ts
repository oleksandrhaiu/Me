import { t } from "@/lib/i18n";
import { createHash, timingSafeEqual } from "node:crypto";
import { respond } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadContext, unwrap } from "@/lib/today/context";
import { sendDueNotifications } from "@/lib/today/notify";

const digest = (value: string) => createHash("sha256").update(value).digest();

/** Раз в столько минут закрываем прошедшие дни у всех. Кратно сдвигам часовых поясов: полночь не пропустим. */
const CLOSE_EVERY = 15;

/**
 * Раз в минуту вызывается из pg_cron, см. миграцию scheduler. Обходить всех каждую минуту нельзя: это
 * сотни запросов и лимиты Supabase. Полная проверка — только тем, кому есть куда слать push или у кого
 * идёт игра или фокус. Остальным уведомления покажет открытое приложение: их проверяет /api/today.
 */
export async function POST(request: Request) {
  return respond(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret) throw new Error("Не задан CRON_SECRET, см. .env.example");
    const header = request.headers.get("authorization") ?? "";
    if (!timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
      throw new RuleError(t("Нет доступа"), 401);
    }

    const db = createAdminClient();
    const found = await Promise.all([
      db.from("push_subscriptions").select("user_id"),
      db.from("game_sessions").select("user_id").is("ended_at", null),
      db.from("focus_sessions").select("user_id").is("ended_at", null),
    ]);
    const active = new Set(
      found.flatMap((result) => unwrap(result) ?? []).map((row) => row.user_id),
    );
    for (const userId of active) {
      // Сбой у одного человека не должен оставить без уведомлений остальных.
      await sendDueNotifications(userId).catch((error) =>
        console.error("Уведомления не отправлены", error),
      );
    }

    if (new Date().getUTCMinutes() % CLOSE_EVERY === 0) {
      const profiles = unwrap(await db.from("profiles").select("user_id")) ?? [];
      for (const { user_id } of profiles) {
        if (active.has(user_id)) continue;
        // Прошедшие дни loadContext закрывает сам.
        await loadContext(user_id).catch((error) => console.error("День не закрыт", error));
      }
    }
    return { ok: true };
  });
}
