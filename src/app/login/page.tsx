import { loadLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { InstallGuide } from "@/components/install-guide";
import { LanguagePicker } from "@/components/settings/language-picker";
import { LoginForm } from "./login-form";

const NOTES: Record<string, string> = {
  get expired() {
    return t("Ссылка устарела. Запроси письмо ещё раз");
  },
  get failed() {
    return t("Не получилось войти. Попробуй ещё раз");
  },
  get deleted() {
    return t("Аккаунт удалён");
  },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await loadLanguage();
  const { mail, password } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-8 px-4 py-12">
      <header className="flex justify-center">
        <Logo className="text-6xl" />
      </header>
      <div className="flex justify-center">
        <LanguagePicker signedIn={false} />
      </div>
      <LoginForm
        note={typeof mail === "string" ? NOTES[mail] : undefined}
        forget={mail === "deleted"}
        password={password !== undefined}
      />
      <InstallGuide folded />
      <Link
        href="/privacy"
        className="mx-auto text-sm text-muted underline-offset-4 hover:text-foreground hover:underline"
      >
        {t("Конфиденциальность")}
      </Link>
    </main>
  );
}
