import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Сюда ведёт ссылка из письма. Если её открыли в другом браузере, войти сразу не выйдет,
 * но почта уже подтверждена: остаётся ввести пароль.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  if (searchParams.has("error_code") || searchParams.has("error")) return to("/login?mail=expired");

  const code = searchParams.get("code");
  if (code) {
    const { error } = await (await createClient()).auth.exchangeCodeForSession(code);
    if (!error) return to("/");
  }
  return to("/login?mail=confirmed");
}
