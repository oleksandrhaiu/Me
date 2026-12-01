import { redirect } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Alerts } from "@/components/today/alerts";
import { TodayProvider } from "@/components/today/today-provider";
import { currentUserId } from "@/lib/supabase/user";
import { getTodayState } from "@/lib/today/state";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  return (
    <TodayProvider initialState={await getTodayState(userId)}>
      <div className="mx-auto max-w-md px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32">
        <header className="mb-6">
          <Logo />
        </header>
        <OfflineBanner />
        <main>{children}</main>
        <BottomNav />
      </div>
      <Alerts />
    </TodayProvider>
  );
}
