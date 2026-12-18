import { pageTitle } from "@/lib/i18n/server";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { currentUser } from "@/lib/supabase/user";
import { WelcomeForm } from "./welcome-form";

export const generateMetadata = pageTitle("Знакомство");

/** Первый вход через Google: имя человек выбирает сам, потому что его видят другие. */
export default async function WelcomePage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <header className="flex justify-center">
        <Logo className="text-6xl" />
      </header>
      <WelcomeForm name={user.name.split(" ")[0].slice(0, 40)} />
    </main>
  );
}
