import { pageTitle } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { PersonScreen } from "@/components/people/person";
import { currentUserId } from "@/lib/supabase/user";

export const generateMetadata = pageTitle("Профиль");

export default async function PersonRoute({ params }: PageProps<"/people/[id]">) {
  const [{ id }, me] = await Promise.all([params, currentUserId()]);
  if (!me) redirect("/login");
  if (id === me) redirect("/me");
  return <PersonScreen key={id} id={id} me={me} />;
}
