import { t } from "@/lib/i18n";
import { createHash, timingSafeEqual } from "node:crypto";
import { respond } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";
import { sendDueNotifications } from "@/lib/today/notify";

const digest = (value: string) => createHash("sha256").update(value).digest();

// Раз в минуту вызывается из pg_cron, см. миграцию scheduler.
export async function POST(request: Request) {
  return respond(async () => {
    const secret = process.env.CRON_SECRET;
    if (!secret) throw new Error("Не задан CRON_SECRET, см. .env.example");
    const header = request.headers.get("authorization") ?? "";
    if (!timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) {
      throw new RuleError(t("Нет доступа"), 401);
    }

    const profiles = unwrap(await createAdminClient().from("profiles").select("user_id")) ?? [];
    for (const profile of profiles) {
      // Сбой у одного человека не должен оставить без уведомлений остальных.
      await sendDueNotifications(profile.user_id).catch((error) =>
        console.error("Уведомления не отправлены", error),
      );
    }
    return { ok: true };
  });
}
