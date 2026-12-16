import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PersonScreen } from "@/components/people/person";
import { currentUserId } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Профиль" };

export default async function PersonRoute({ params }: PageProps<"/people/[id]">) {
  const [{ id }, me] = await Promise.all([params, currentUserId()]);
  if (!me) redirect("/login");
  return <PersonScreen key={id} id={id} me={me} />;
}
