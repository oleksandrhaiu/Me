import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { OpenApp } from "./open-app";

export const metadata: Metadata = { title: "Вход в приложение", referrer: "no-referrer" };

/** Браузер после входа через Google: отдаёт код приложению для Mac. */
export default async function AppLoginPage({ searchParams }: PageProps<"/auth/app">) {
  const { code } = await searchParams;
  if (typeof code !== "string" || !/^[\w-]+$/.test(code)) redirect("/login?mail=failed");
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-8 px-4 py-12 text-center">
      <Logo className="text-6xl" />
      <OpenApp link={`me-balance://auth?code=${code}`} />
      <p className="text-sm text-muted">
        Нет приложения?{" "}
        <Link href="/login" className="font-semibold text-primary">
          Войти на сайте
        </Link>
      </p>
    </main>
  );
}
