import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RatingScreen } from "@/components/people/rating";
import { currentUserId } from "@/lib/supabase/user";

export const metadata: Metadata = { title: "Рейтинг" };

export default async function RatingRoute() {
  const me = await currentUserId();
  if (!me) redirect("/login");
  return <RatingScreen me={me} />;
}
