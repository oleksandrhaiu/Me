import { NextResponse, type NextRequest } from "next/server";
import { APP_LOGIN_COOKIE, APP_LOGIN_SECONDS } from "@/lib/rules/settings";
import { supabaseEnv } from "@/lib/supabase/env";

/** Приложение для Mac открывает вход через Google здесь. Помечаем браузер и ведём дальше. */
export function GET(request: NextRequest) {
  const target = URL.parse(request.nextUrl.searchParams.get("to") ?? "");
  const { origin } = new URL(supabaseEnv().url);
  // Только на страницу входа своей базы: иначе ссылкой можно увести куда угодно.
  if (target?.origin !== origin || target.pathname !== "/auth/v1/authorize") {
    return NextResponse.redirect(new URL("/login?mail=failed", request.url));
  }
  const response = NextResponse.redirect(target);
  response.cookies.set(APP_LOGIN_COOKIE, "1", {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/auth",
    maxAge: APP_LOGIN_SECONDS,
  });
  return response;
}
