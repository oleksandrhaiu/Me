import "server-only";
import { createClient } from "./server";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  emoji: string | null;
  photo: string | null;
  /** Есть ли вход по почте. Если нет, человек входит только через Google. */
  hasPassword: boolean;
  /** Когда человек вошёл на этом устройстве, в секундах. */
  signedInAt: number;
}

/** Вошедший пользователь из проверенного токена. */
export async function currentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  const { sub, email = "", user_metadata, app_metadata, amr = [] } = data.claims;
  return {
    id: sub,
    email,
    // Поле name при каждом входе перезаписывает Google, выбранное имя лежит в nick.
    name: String(user_metadata?.nick ?? user_metadata?.name ?? ""),
    emoji: user_metadata?.emoji ?? null,
    photo: user_metadata?.photo ?? null,
    hasPassword: (app_metadata?.providers ?? ["email"]).includes("email"),
    signedInAt: Math.max(0, ...amr.map((item) => (typeof item === "string" ? 0 : item.timestamp))),
  };
}

export async function currentUserId(): Promise<string | null> {
  return (await currentUser())?.id ?? null;
}
