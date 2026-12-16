import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Feed } from "@/components/people/feed";
import { currentUserId } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Люди" };

export default async function PeopleRoute() {
  const me = await currentUserId();
  if (!me) redirect("/login");
  return <Feed me={me} />;
}
