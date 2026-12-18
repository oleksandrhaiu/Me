"use server";

import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string; email: string; name?: string; sent?: boolean } | null;

const LOGIN_ERRORS: Record<string, string> = {
  get invalid_credentials() {
    return t("Неверная почта или пароль");
  },
  get email_not_confirmed() {
    return t("Сначала открой ссылку из письма");
  },
};

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  enterLanguage(await loadLanguage());
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return {
      error: LOGIN_ERRORS[error.code ?? ""] ?? t("Не получилось войти. Попробуй ещё раз"),
      email,
    };
  }
  redirect("/");
}

async function confirmUrl() {
  const list = await headers();
  return `${list.get("x-forwarded-proto") ?? "http"}://${list.get("host")}/auth/confirm`;
}

const SIGNUP_ERRORS: Record<string, string> = {
  get signup_disabled() {
    return t("Регистрация сейчас закрыта");
  },
  get weak_password() {
    return t("Слишком простой пароль");
  },
  get email_address_invalid() {
    return t("Проверь адрес почты");
  },
  get email_address_not_authorized() {
    return t("На эту почту письмо пока не отправить");
  },
  get over_email_send_rate_limit() {
    return t("Слишком много писем. Попробуй позже");
  },
  get over_request_rate_limit() {
    return t("Слишком часто. Попробуй позже");
  },
};

export async function signup(_previous: LoginState, formData: FormData): Promise<LoginState> {
  enterLanguage(await loadLanguage());
  const email = String(formData.get("email") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!name || name.length > 40) return { error: t("Имя — от 1 до 40 символов"), email, name };
  if (password.length < MIN_PASSWORD) {
    return { error: t("Пароль — от {0} символов", MIN_PASSWORD), email, name };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name, timezone: String(formData.get("timezone") ?? "") },
      emailRedirectTo: await confirmUrl(),
    },
  });
  if (error) {
    return {
      error:
        SIGNUP_ERRORS[error.code ?? ""] ?? t("Не получилось создать аккаунт. Попробуй ещё раз"),
      email,
      name,
    };
  }
  if (data.session) redirect("/");
  // Если такая почта уже есть, ответ такой же: так нельзя узнать, кто здесь зарегистрирован.
  return { sent: true, email };
}

export async function loginWithGoogle(): Promise<{ error: string }> {
  enterLanguage(await loadLanguage());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await confirmUrl(), queryParams: { prompt: "select_account" } },
  });
  if (error || !data.url) return { error: t("Не получилось открыть вход через Google") };
  redirect(data.url);
}

/** Ответ всегда одинаковый: по нему нельзя узнать, есть ли такой аккаунт. */
export async function requestReset(_previous: LoginState, formData: FormData): Promise<LoginState> {
  enterLanguage(await loadLanguage());
  const email = String(formData.get("email") ?? "").trim();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: await confirmUrl(),
  });
  if (error) console.error(error);
  return { sent: true, email };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
