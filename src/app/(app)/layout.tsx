import { redirect } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <div className="mx-auto max-w-md px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-32">
      <header className="mb-6">
        <Logo />
      </header>
      <main>{children}</main>
      <BottomNav />
    </div>
  );
}
