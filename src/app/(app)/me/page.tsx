import { pageTitle } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { PersonScreen } from "@/components/people/person";
import { currentUserId } from "@/lib/supabase/user";

export const generateMetadata = pageTitle("Профиль");

/** Свой профиль: первая вкладка раздела «Я». */
export default async function MeRoute() {
  const me = await currentUserId();
  if (!me) redirect("/login");
  return <PersonScreen id={me} me={me} />;
}
