"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { currentUser } from "@/lib/supabase/user";

export type FormState = { error?: string; saved?: boolean } | null;

const MIN_PASSWORD = 8;

export async function saveName(_previous: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length > 40) return { error: "Не длиннее 40 символов" };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { name } });
  if (error) return { error: "Не получилось сохранить" };
  // Имя лежит в токене, поэтому токен нужен свежий.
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
