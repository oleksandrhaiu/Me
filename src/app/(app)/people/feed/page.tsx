import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Feed } from "@/components/people/feed";
import { currentUserId } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Лента" };

export default async function FeedRoute() {
  const me = await currentUserId();
  if (!me) redirect("/login");
  return <Feed me={me} />;
}
