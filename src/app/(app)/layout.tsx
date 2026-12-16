import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell/app-shell";
import { Alerts } from "@/components/today/alerts";
import { TodayProvider } from "@/components/today/today-provider";
import { currentUserId } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  return (
    <TodayProvider initialState={await getTodayState(await loadContext(userId))}>
      <AppShell>{children}</AppShell>
      <Alerts />
    </TodayProvider>
  );
}
