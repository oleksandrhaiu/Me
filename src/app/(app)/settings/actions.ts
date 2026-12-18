"use server";

import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteFiles } from "@/lib/files";
import { isEmoji } from "@/lib/rules/emoji";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { passwordError } from "@/lib/supabase/password";
import { createClient } from "@/lib/supabase/server";
import { currentUser } from "@/lib/supabase/user";

export type FormState = { error?: string; saved?: boolean } | null;

export async function saveProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  enterLanguage(await loadLanguage());
  const user = await currentUser();
  if (!user) return { error: t("Нужно войти") };
  const name = String(formData.get("name") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const emoji = String(formData.get("emoji") ?? "") || null;
  if (!name || name.length > 40) return { error: t("Имя — от 1 до 40 символов") };
  if (bio.length > 200) return { error: t("О себе — не длиннее 200 символов") };
  if (emoji && !isEmoji(emoji)) return { error: t("Выбери один эмодзи") };

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ name, emoji, bio: bio || null })
    .eq("user_id", user.id);
  if (error) return { error: t("Не получилось сохранить") };
  // Копия в токене нужна меню: оно рисуется раньше, чем приходят данные.
  const supabase = await createClient();
  await supabase.auth.updateUser({ data: { nick: name, emoji } });
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return { saved: true };
}

/** Без пароля личность подтверждает только свежий вход. */
const FRESH_SECONDS = 15 * 60;

/** Без пароля сменить его или удалить аккаунт мог бы любой, кто сел за открытый ноутбук. */
async function checkPassword(email: string, password: FormDataEntryValue | null) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(password ?? ""),
  });
  if (!error) return null;
  return error.code === "invalid_credentials"
    ? t("Пароль не подошёл")
    : t("Не получилось проверить пароль. Попробуй чуть позже");
}

export async function changePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  enterLanguage(await loadLanguage());
  const user = await currentUser();
  if (!user) return { error: t("Нужно войти") };
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: t("Минимум {0} символов", MIN_PASSWORD) };

  const supabase = await createClient();
  const wrong = await checkPassword(user.email, formData.get("current"));
  if (wrong) return { error: wrong };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: passwordError(error.code) };
  await supabase.auth.signOut({ scope: "others" });
  return { saved: true };
}

/** Файлы стираем сами, а строки база удаляет вместе с аккаунтом: это проверяет тест. */
export async function deleteAccount(_previous: FormState, formData: FormData): Promise<FormState> {
  enterLanguage(await loadLanguage());
  const user = await currentUser();
  if (!user) return { error: t("Нужно войти") };
  if (user.hasPassword) {
    const wrong = await checkPassword(user.email, formData.get("password"));
    if (wrong) return { error: wrong };
  } else if (Date.now() / 1000 - user.signedInAt > FRESH_SECONDS) {
    return { error: t("Сначала выйди и снова войди через Google, потом сразу удаляй") };
  }

  try {
    await deleteFiles(user.id);
  } catch (error) {
    console.error(error);
    return { error: t("Не получилось удалить аккаунт. Попробуй чуть позже") };
  }
  const { error } = await createAdminClient().auth.admin.deleteUser(user.id);
  if (error) {
    console.error(error);
    return { error: t("Не получилось удалить аккаунт. Попробуй чуть позже") };
  }
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?mail=deleted");
}
