import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Клиент с полным доступом в обход RLS. Каждый запрос обязан фильтровать
 * строки по user_id проверенного пользователя.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Не задан SUPABASE_SECRET_KEY, см. .env.example");
  return createClient<Database>(supabaseEnv().url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
