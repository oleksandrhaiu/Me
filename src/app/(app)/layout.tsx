import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AccountAppearanceScript, AppearanceSync } from "@/components/appearance";
import { Snow } from "@/components/snow/snow";
import { MotionProvider } from "@/components/motion-provider";
import { AppBody } from "@/components/shell/app-shell";
import { AppNav } from "@/components/shell/app-nav";
import { AppSkeleton } from "@/components/shell/skeletons";
import { TodayProvider } from "@/components/today/today-provider";
import type { Person } from "@/lib/people/types";
import { RuleError } from "@/lib/rules/error";
import { DEFAULT_PREFS, prefsOf } from "@/lib/rules/prefs";
import { readSidebar } from "@/lib/rules/sidebar";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentUser } from "@/lib/supabase/user";
import { loadContext } from "@/lib/today/context";
import { getTodayState } from "@/lib/today/state";

/** Аккаунт могли удалить на другом устройстве, тогда здесь остаётся только выйти. */
async function loadDay(userId: string) {
  try {
    return await getTodayState(await loadContext(userId));
  } catch (error) {
    if (error instanceof RuleError && error.status === 401) return null;
    throw error;
  }
}

async function Today({
  userId,
  person,
  children,
}: {
  userId: string;
  person: Person;
  children: ReactNode;
}) {
  const day = await loadDay(userId);
  if (!day) redirect("/auth/out");
  return (
    <TodayProvider initialState={day}>
      <AppearanceSync />
      <Snow />
      <AppBody person={person}>{children}</AppBody>
    </TodayProvider>
  );
}

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const person = {
    id: user.id,
    name: user.name || user.email,
    emoji: user.emoji,
    photo: user.photo,
  };
  // Меню зависит от настроек: режим без игр и разделы в нижнем меню телефона.
  const { data: settings } = await createAdminClient()
    .from("settings")
    .select()
    .eq("user_id", user.id)
    .maybeSingle();
  const prefs = settings ? prefsOf(settings) : DEFAULT_PREFS;

  // Меню и каркас уходят в браузер сразу, данные дня догоняют их в том же ответе.
  return (
    <MotionProvider>
      {/* Тема аккаунта встаёт до отрисовки, даже если это устройство видит её впервые. */}
      <AccountAppearanceScript {...prefs} />
      {/* Не ниже экрана: если страница короче, iPhone кончает окно над полоской «Домой»,
          и под меню остаётся пустая полоса. */}
      {/* Отступ --top нужен и планшету: меню стоит сверху, и iPad размыл бы его под часами. */}
      <div className="flex min-h-lvh flex-col pt-(--top) pb-[calc(6rem+var(--strip,0px))] md:h-dvh md:min-h-0 md:overflow-hidden md:pb-0">
        <AppNav person={person} prefs={prefs} order={readSidebar(settings?.sidebar).nav} />
        <div className="flex min-h-0 flex-1 max-md:flex-col max-md:overflow-x-clip">
          <Suspense fallback={<AppSkeleton />}>
            <Today userId={user.id} person={person}>
              {children}
            </Today>
          </Suspense>
        </div>
      </div>
    </MotionProvider>
  );
}
