import { createHash, randomBytes } from "node:crypto";
import { requireUserId, respond } from "@/lib/api";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

async function saveHash(userId: string, hash: string | null) {
  unwrap(
    await createAdminClient()
      .from("profiles")
      .update({ api_token_hash: hash })
      .eq("user_id", userId),
  );
}

// Новый токен заменяет старый. Сам токен виден только в этом ответе, в базе лежит хэш.
export async function POST() {
  return respond(async () => {
    const userId = await requireUserId();
    const token = randomBytes(32).toString("base64url");
    await saveHash(userId, createHash("sha256").update(token).digest("hex"));
    return { token };
  });
}

export async function DELETE() {
  return respond(async () => {
    await saveHash(await requireUserId(), null);
    return { ok: true };
  });
}
