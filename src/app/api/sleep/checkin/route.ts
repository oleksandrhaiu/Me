import { t } from "@/lib/i18n";
import { createHash } from "node:crypto";
import { respond } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadContext, unwrap } from "@/lib/today/context";
import { recordSleep } from "@/lib/today/sleep";

// Авточекин из «Команд» на iPhone: вход по личному токену, вид отметки решает сервер.
export async function POST(request: Request) {
  return respond(async () => {
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
    if (!token) throw new RuleError(t("Нужен токен"), 401);

    const hash = createHash("sha256").update(token).digest("hex");
    const profile = unwrap(
      await createAdminClient()
        .from("profiles")
        .select("user_id")
        .eq("api_token_hash", hash)
        .maybeSingle(),
    );
    if (!profile) throw new RuleError(t("Токен не подходит"), 401);

    return { recorded: await recordSleep(await loadContext(profile.user_id), null, "shortcut") };
  });
}
