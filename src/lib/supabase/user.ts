import "server-only";
import { createClient } from "./server";

/** Идентификатор вошедшего пользователя из проверенного токена. */
export async function currentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.sub ?? null;
}
