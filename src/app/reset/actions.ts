"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { MIN_PASSWORD, RESET_COOKIE } from "@/lib/rules/settings";
import { passwordError } from "@/lib/supabase/password";
import { createClient } from "@/lib/supabase/server";
import { currentUserId } from "@/lib/supabase/user";

/** Старый пароль не спрашиваем, поэтому пускаем только по свежей ссылке из письма. */
export async function resetPassword(
  _previous: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  const store = await cookies();
  const userId = await currentUserId();
  if (!userId || store.get(RESET_COOKIE)?.value !== userId) {
    return { error: "Ссылка устарела. Запроси новое письмо на странице входа" };
  }
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Минимум ${MIN_PASSWORD} символов` };

  const { auth } = await createClient();
  const { error } = await auth.updateUser({ password });
  // Тот же пароль — не беда: человек уже доказал, что почта его.
  if (error && error.code !== "same_password") return { error: passwordError(error.code) };
  await auth.signOut({ scope: "others" });
  store.delete({ name: RESET_COOKIE, path: "/reset" });
  redirect("/");
}
