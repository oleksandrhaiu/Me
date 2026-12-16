import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

const NOTES: Record<string, string> = {
  confirmed:
    "Почта подтверждена, теперь войди. Если меняешь пароль, открой ссылку в том же браузере, где просишь письмо",
  expired: "Ссылка устарела. Запроси письмо ещё раз",
  deleted: "Аккаунт удалён",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { mail } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <header className="flex justify-center">
        <Logo className="text-7xl" />
      </header>
      <LoginForm note={typeof mail === "string" ? NOTES[mail] : undefined} forget={mail === "deleted"} />
    </main>
  );
}
