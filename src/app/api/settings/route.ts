import { readJson, requireUserId, respond } from "@/lib/api";
import { parseSettings } from "@/lib/rules/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadContext, unwrap } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

export async function PUT(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    const { profile, settings } = parseSettings(await readJson(request));
    const db = createAdminClient();
    unwrap(
      await db
        .from("settings")
        .update({ ...settings, updated_at: new Date().toISOString() })
        .eq("user_id", userId),
    );
    unwrap(await db.from("profiles").update(profile).eq("user_id", userId));
    // Контекст читаем после записи: день и окна считаются уже по новым правилам.
    return getTodayState(await loadContext(userId));
  });
}
