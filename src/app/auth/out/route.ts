import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { currentUserId } from "@/lib/supabase/user";
import { unwrap } from "@/lib/today/context";

/** Выход на устройствах, где остался вход в уже удалённый аккаунт. Живой аккаунт не трогает. */
export async function GET(request: NextRequest) {
  const userId = await currentUserId();
  if (!userId) return NextResponse.redirect(new URL("/login", request.url));
  const profile = unwrap(
    await createAdminClient()
      .from("profiles")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle(),
  );
  if (profile) return NextResponse.redirect(new URL("/", request.url));
  await (await createClient()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/login?mail=deleted", request.url));
}
