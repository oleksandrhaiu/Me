import { redirect } from "next/navigation";
import { TodayScreen } from "@/components/today/today-screen";
import { currentUserId } from "@/lib/supabase/user";
import { getTodayState } from "@/lib/today/state";

export default async function TodayPage() {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  return <TodayScreen initialState={await getTodayState(userId)} />;
}
