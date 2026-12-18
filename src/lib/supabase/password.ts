import { t } from "@/lib/i18n";
/** Почему не удалось поставить новый пароль. */
export function passwordError(code: string | undefined): string {
  if (code === "same_password") return t("Новый пароль совпадает со старым");
  if (code === "weak_password") return t("Слишком простой пароль");
  return t("Не получилось сменить пароль");
}
