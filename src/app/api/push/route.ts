import { currentLocale, t } from "@/lib/i18n";
import { readJson, readText, requireUserId, respond } from "@/lib/api";
import { RuleError } from "@/lib/rules/error";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

function readEndpoint(value: unknown): string {
  const endpoint = readText(value, 2000);
  if (!URL.canParse(endpoint) || new URL(endpoint).protocol !== "https:") {
    throw new RuleError(t("Неверный запрос"), 400);
  }
  return endpoint;
}

export async function POST(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { endpoint, keys } = await readJson(request);
    // Уведомления придут на том языке, на котором их включили.
    unwrap(
      await createAdminClient()
        .from("profiles")
        .update({ locale: currentLocale() })
        .eq("user_id", userId),
    );
    const { p256dh, auth } = (keys ?? {}) as Record<string, unknown>;
    unwrap(
      await createAdminClient()
        .from("push_subscriptions")
        .upsert(
          {
            user_id: userId,
            endpoint: readEndpoint(endpoint),
            keys: { p256dh: readText(p256dh, 200), auth: readText(auth, 200) },
            device_label: request.headers.get("user-agent")?.slice(0, 200) ?? null,
          },
          { onConflict: "endpoint" },
        ),
    );
    return { ok: true };
  });
}

export async function DELETE(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { endpoint } = await readJson(request);
    unwrap(
      await createAdminClient()
        .from("push_subscriptions")
        .delete()
        .match({ user_id: userId, endpoint: readEndpoint(endpoint) }),
    );
    return { ok: true };
  });
}
