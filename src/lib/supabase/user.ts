import "server-only";
import { createClient } from "./server";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
}

/** Вошедший пользователь из проверенного токена. */
export async function currentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, email = "", user_metadata } = data.claims;
  return { id: sub, email, name: String(user_metadata?.name ?? "") };
}

export async function currentUserId(): Promise<string | null> {
  return (await currentUser())?.id ?? null;
}
