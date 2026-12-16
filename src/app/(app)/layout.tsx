import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { MotionProvider } from "@/components/motion-provider";
import { AppBody } from "@/components/shell/app-shell";
import { AppNav } from "@/components/shell/app-nav";
import { AppSkeleton } from "@/components/shell/skeletons";
import { TodayProvider } from "@/components/today/today-provider";
import { currentUser } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

async function Today({ userId, children }: { userId: string; children: ReactNode }) {
  return (
    <TodayProvider initialState={await getTodayState(await loadContext(userId))}>
      <AppBody>{children}</AppBody>
    </TodayProvider>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await currentUser();
  if (!user) redirect("/login");

  // Меню и каркас уходят в браузер сразу, данные дня догоняют их в том же ответе.
  return (
    <MotionProvider>
      <div className="flex flex-col pt-[env(safe-area-inset-top)] pb-24 md:h-dvh md:flex-row md:overflow-hidden md:p-0">
        <AppNav person={{ name: user.name || user.email, emoji: user.emoji }} />
        <Suspense fallback={<AppSkeleton />}>
          <Today userId={user.id}>{children}</Today>
        </Suspense>
      </div>
    </MotionProvider>
  );
}
