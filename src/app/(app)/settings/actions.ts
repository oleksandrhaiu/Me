"use server";

import { revalidatePath } from "next/cache";
import { isEmoji } from "@/lib/rules/emoji";
import { MIN_PASSWORD } from "@/lib/rules/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { currentUser } from "@/lib/supabase/user";

export type FormState = { error?: string; saved?: boolean } | null;

export async function saveProfile(_previous: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Нужно войти" };
  const name = String(formData.get("name") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const emoji = String(formData.get("emoji") ?? "") || null;
  if (!name || name.length > 40) return { error: "Имя — от 1 до 40 символов" };
  if (bio.length > 200) return { error: "О себе — не длиннее 200 символов" };
  if (emoji && !isEmoji(emoji)) return { error: "Выбери один эмодзи" };

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ name, emoji, bio: bio || null })
    .eq("user_id", user.id);
  if (error) return { error: "Не получилось сохранить" };
  // Копия в токене нужна меню: оно рисуется раньше, чем приходят данные.
  const supabase = await createClient();
  await supabase.auth.updateUser({ data: { name, emoji } });
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return { saved: true };
}

export async function changePassword(_previous: FormState, formData: FormData): Promise<FormState> {
  const user = await currentUser();
  if (!user) return { error: "Нужно войти" };
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Минимум ${MIN_PASSWORD} символов` };

  const supabase = await createClient();
  // Без старого пароля его мог бы сменить любой, кто сел за открытый ноутбук.
  const { error: wrong } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: String(formData.get("current") ?? ""),
  });
  if (wrong) {
    return {
      error:
        wrong.code === "invalid_credentials"
          ? "Текущий пароль не подошёл"
          : "Не получилось проверить пароль. Попробуй чуть позже",
    };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "Новый пароль совпадает со старым"
          : error.code === "weak_password"
            ? "Слишком простой пароль"
            : "Не получилось сменить пароль",
    };
  }
  await supabase.auth.signOut({ scope: "others" });
  return { saved: true };
}
