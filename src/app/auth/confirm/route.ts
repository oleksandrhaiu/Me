import { NextResponse, type NextRequest } from "next/server";
import { APP_LOGIN_COOKIE, RESET_COOKIE, RESET_SECONDS } from "@/lib/rules/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Сюда возвращает Google и ведут ссылки из писем: подтверждение почты и новый пароль. Ссылка с token_hash
 * работает в любом браузере, с code — только в том, где письмо запросили.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  // Вход начали в приложении для Mac: пара к коду лежит в его окне, отдаём код туда.
  const forApp = searchParams.get("code");
  if (forApp && request.cookies.has(APP_LOGIN_COOKIE)) {
    const response = to(`/auth/app?code=${encodeURIComponent(forApp)}`);
    response.cookies.delete({ name: APP_LOGIN_COOKIE, path: "/auth" });
    return response;
  }
  if (searchParams.get("error_code") === "otp_expired") return to("/login?mail=expired");

  const { auth } = await createClient();
  const enter = async (userId: string | undefined, recovery: boolean) => {
    if (!userId) return to("/login?mail=failed");
    if (!recovery) {
      const { data } = await createAdminClient()
        .from("profiles")
        .select("name")
        .eq("user_id", userId)
        .maybeSingle();
      return to(data?.name === "" ? "/welcome" : "/");
    }
    const response = to("/reset");
    // Пропуск к смене пароля без старого: его даёт только письмо.
    response.cookies.set(RESET_COOKIE, userId, {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/reset",
      maxAge: RESET_SECONDS,
    });
    return response;
  };

  const tokenHash = searchParams.get("token_hash");
  if (tokenHash) {
    const recovery = searchParams.get("type") === "recovery";
    const { data, error } = await auth.verifyOtp({
      token_hash: tokenHash,
      type: recovery ? "recovery" : "email",
    });
    return error ? to("/login?mail=expired") : enter(data.user?.id, recovery);
  }

  const code = searchParams.get("code");
  if (code) {
    const { data, error } = await auth.exchangeCodeForSession(code);
    if (!error) {
      // Тип письма библиотека возвращает, но в её типах этого поля нет.
      const { redirectType } = data as { redirectType?: string | null };
      return enter(data.user?.id, redirectType === "recovery");
    }
  }
  return to("/login?mail=failed");
}
