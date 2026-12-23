import { redirect } from "next/navigation";
import { loadLanguage, pageTitle } from "@/lib/i18n/server";
import { SettingsList } from "@/components/settings/settings-nav";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/supabase/user";
import { SettingsSectionView } from "./section";

export const generateMetadata = pageTitle("Настройки");

/** На телефоне — список разделов, на компьютере сразу открыт профиль. */
export default async function SettingsPage() {
  await loadLanguage();
  const user = await currentUser();
  if (!user) redirect("/login");
  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("name, photo")
    .eq("user_id", user.id)
    .single();
  if (error) throw error;
  return (
    <>
      <SettingsList person={data} />
      <div className="max-lg:hidden">
        <SettingsSectionView id="profile" />
      </div>
    </>
  );
}
