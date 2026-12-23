"use server";

import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { isLook, isTheme } from "@/lib/rules/appearance";
import { POINTS_MODES } from "@/lib/rules/prefs";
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

/** Имя, часовой пояс, оформление и режим очков нового профиля. */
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

  const db = createAdminClient();
  const { error } = await db
    .from("profiles")
    .update({ name, ...(isTimeZone(timezone) && { timezone }) })
    .match({ user_id: userId, name: "" });
  if (error) return { error: t("Не получилось сохранить") };
  // Не сохранилось — не страшно: останется основная тема, её меняют в настройках.
  const [look, theme] = [formData.get("look"), formData.get("theme")];
  if (isLook(look) && isTheme(theme)) {
    await db.from("settings").update({ look, theme }).eq("user_id", userId);
  }
  const mode = POINTS_MODES.find((key) => key === formData.get("mode"));
  if (mode) await db.from("settings").update({ points_mode: mode }).eq("user_id", userId);
  const { auth } = await createClient();
  await auth.updateUser({ data: { nick: name } });
  await auth.refreshSession();
  redirect("/");
}
