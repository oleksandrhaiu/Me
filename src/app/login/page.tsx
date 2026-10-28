import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <header className="flex flex-col items-center gap-3 text-center">
        <Logo className="text-7xl" />
        <p className="text-muted">Сначала дисциплина — потом дофамин</p>
      </header>
      <LoginForm />
    </main>
  );
}
