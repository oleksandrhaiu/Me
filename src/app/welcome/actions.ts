"use server";

import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { currentUserId } from "@/lib/supabase/user";

function isTimeZone(zone: string) {
  try {
    new Intl.DateTimeFormat("ru", { timeZone: zone });
    return /^[A-Za-z]/.test(zone);
  } catch {
    return false;
  }
}

/** Имя и часовой пояс нового профиля. У знакомого профиля ничего не меняет. */
export async function introduce(
  _previous: { error: string } | null,
  formData: FormData,
): Promise<{ error: string }> {
  enterLanguage(await loadLanguage());
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const name = String(formData.get("name") ?? "").trim();
  const timezone = String(formData.get("timezone") ?? "");
  if (!name || name.length > 40) return { error: t("Имя — от 1 до 40 символов") };

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ name, ...(isTimeZone(timezone) && { timezone }) })
    .match({ user_id: userId, name: "" });
  if (error) return { error: t("Не получилось сохранить") };
  const { auth } = await createClient();
  await auth.updateUser({ data: { nick: name } });
  await auth.refreshSession();
  redirect("/");
}
