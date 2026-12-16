"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string; email: string; name?: string; sent?: boolean } | null;

const LOGIN_ERRORS: Record<string, string> = {
  invalid_credentials: "Неверная почта или пароль",
  email_not_confirmed: "Сначала открой ссылку из письма",
};

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: LOGIN_ERRORS[error.code ?? ""] ?? "Не получилось войти. Попробуй ещё раз", email };
  }
  redirect("/");
}

const SIGNUP_ERRORS: Record<string, string> = {
  signup_disabled: "Регистрация сейчас закрыта",
  weak_password: "Слишком простой пароль",
  email_address_invalid: "Проверь адрес почты",
  email_address_not_authorized: "На эту почту письмо пока не отправить",
  over_email_send_rate_limit: "Слишком много писем. Попробуй позже",
  over_request_rate_limit: "Слишком часто. Попробуй позже",
};

export async function signup(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!name || name.length > 40) return { error: "Имя — от 1 до 40 символов", email, name };
  if (password.length < MIN_PASSWORD) {
    return { error: `Пароль — от ${MIN_PASSWORD} символов`, email, name };
  }

  const requestHeaders = await headers();
  const origin = `${requestHeaders.get("x-forwarded-proto") ?? "http"}://${requestHeaders.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, timezone: String(formData.get("timezone") ?? "") },
      emailRedirectTo: `${origin}/auth/confirm`,
    },
  });
  if (error) {
    return {
      error: SIGNUP_ERRORS[error.code ?? ""] ?? "Не получилось создать аккаунт. Попробуй ещё раз",
      email,
      name,
    };
  }
  if (data.session) redirect("/");
  // Если такая почта уже есть, ответ такой же: так нельзя узнать, кто здесь зарегистрирован.
  return { sent: true, email };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
