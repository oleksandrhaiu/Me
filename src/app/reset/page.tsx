import type { Metadata } from "next";
import { Logo } from "@/components/brand/logo";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Новый пароль" };

export default function ResetPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <header className="flex justify-center">
        <Logo className="text-6xl" />
      </header>
      <ResetForm />
    </main>
  );
}
