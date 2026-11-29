import { readJson, respondWithToday } from "@/lib/api";
import { parseSettings } from "@/lib/rules/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

export async function PUT(request: Request) {
  return respondWithToday(async (userId) => {
    const { profile, settings } = parseSettings(await readJson(request));
    const db = createAdminClient();
    unwrap(
      await db
        .from("settings")
        .update({ ...settings, updated_at: new Date().toISOString() })
        .eq("user_id", userId),
    );
    unwrap(await db.from("profiles").update(profile).eq("user_id", userId));
  });
}
