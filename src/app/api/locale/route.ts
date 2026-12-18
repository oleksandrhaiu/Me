import { readJson, requireUserId, respond } from "@/lib/api";
import { isLocale, t } from "@/lib/i18n";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

export async function PUT(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { locale } = await readJson(request);
    if (!isLocale(locale)) throw new RuleError(t("Неверный запрос"), 400);
    unwrap(await createAdminClient().from("profiles").update({ locale }).eq("user_id", userId));
    return { ok: true };
  });
}
