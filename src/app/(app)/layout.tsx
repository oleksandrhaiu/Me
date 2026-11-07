import { redirect } from "next/navigation";
import { BottomNav } from "@/components/bottom-nav";
import { Logo } from "@/components/logo";
import { currentUserId } from "@/lib/supabase/user";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  if (!(await currentUserId())) redirect("/login");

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
